import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

function formatRupiah(value) {
    return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
}

function loadSnapScript(url, clientKey) {
    return new Promise((resolve, reject) => {
        const existing = document.querySelector(`script[data-midtrans-snap="${clientKey}"]`);
        if (existing) {
            resolve();
            return;
        }

        const script = document.createElement('script');
        script.src = url;
        script.dataset.midtransSnap = clientKey;
        script.dataset.clientKey = clientKey;
        script.onload = resolve;
        script.onerror = () => reject(new Error('Gagal memuat Midtrans Snap.'));
        document.head.appendChild(script);
    });
}

export default function CheckoutPage() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const isResultPage = location.pathname === '/checkout/result';
    const [cart, setCart] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState(null);
    const [customer, setCustomer] = useState(null);
    const [pointsRedeemed, setPointsRedeemed] = useState(0);
    const [taxRate, setTaxRate] = useState(0);

    useEffect(() => {
        const savedRedeemedPoints = Number(localStorage.getItem('pos_checkout_redeemed_points') || 0);
        if (savedRedeemedPoints > 0) {
            setPointsRedeemed(savedRedeemedPoints);
        }

        if (isResultPage) {
            const transactionId = localStorage.getItem('pos_midtrans_transaction_id');
            if (transactionId) {
                api.get(`/payments/midtrans/status/${transactionId}`)
                    .then((response) => setResult(response.data.data))
                    .catch(() => setResult({ status: 'pending', midtrans_status: 'pending' }));
            }
            return;
        }

        try {
            setCart(JSON.parse(localStorage.getItem('pos_checkout_cart') || '[]'));
            api.get('/settings')
                .then((response) => setTaxRate(Number(response.data.data?.business?.tax_rate ?? 0)))
                .catch(() => setTaxRate(0));
            const customerId = localStorage.getItem('pos_checkout_customer_id');
            if (customerId) {
                api.get(`/customers/${customerId}`)
                    .then((response) => setCustomer(response.data.data || null))
                    .catch(() => setCustomer(null));
            }
        } catch {
            setCart([]);
        }
    }, [isResultPage]);

    const subtotal = useMemo(
        () => cart.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0),
        [cart],
    );
    const availableDiscount = customer
        ? Math.min(Number(pointsRedeemed || 0), Number(customer.points || 0), Math.round(subtotal))
        : 0;
    const taxableSubtotal = Math.max(0, subtotal - availableDiscount);
    const tax = taxableSubtotal * (taxRate / 100);
    const total = taxableSubtotal + tax;

    async function refreshTransactionStatus(transactionId) {
        try {
            const response = await api.get(`/payments/midtrans/status/${transactionId}`);
            const paymentResult = response.data.data;
            setResult(paymentResult);
            return paymentResult;
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Gagal mengecek status pembayaran.');
            return null;
        }
    }

    async function payNow() {
        if (cart.length === 0) {
            setError('Keranjang checkout kosong.');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const checkoutBranchId = localStorage.getItem('pos_checkout_branch_id') || user?.branch_id || null;
            const checkoutCustomerId = localStorage.getItem('pos_checkout_customer_id') || customer?.id || null;
            const configResponse = await api.get('/payments/midtrans/config');
            const productItems = cart
                .filter((item) => item.type !== 'booking')
                .map((item) => ({
                    product_id: item.id,
                    quantity: item.qty,
                }));
            const serviceBookingIds = cart
                .filter((item) => item.type === 'booking')
                .map((item) => item.booking_id);

            const paymentResponse = await api.post('/payments/midtrans/snap', {
                branch_id: checkoutBranchId ? Number(checkoutBranchId) : null,
                customer_id: checkoutCustomerId ? Number(checkoutCustomerId) : null,
                points_redeemed: availableDiscount,
                items: productItems,
                service_booking_ids: serviceBookingIds,
            });

            const payment = paymentResponse.data.data;
            const config = configResponse.data.data;
            localStorage.setItem('pos_midtrans_transaction_id', String(payment.transaction.id));

            await loadSnapScript(config.snap_url, config.client_key);

            window.snap.pay(payment.snap_token, {
                onSuccess: async () => {
                    const paymentResult = await refreshTransactionStatus(payment.transaction.id);
                    if (paymentResult && ['paid', 'completed'].includes(paymentResult.status)) {
                        navigate('/checkout/result', { replace: true });
                        return;
                    }

                    navigate('/checkout/result', { replace: true });
                },
                onPending: async () => {
                    await refreshTransactionStatus(payment.transaction.id);
                    navigate('/checkout/result');
                },
                onError: async () => {
                    await refreshTransactionStatus(payment.transaction.id);
                    navigate('/checkout/result');
                },
                onClose: async () => {
                    await refreshTransactionStatus(payment.transaction.id);
                    navigate('/checkout/result');
                },
            });
        } catch (requestError) {
            const validation = requestError.response?.data?.errors;
            setError(validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal membuat pembayaran Midtrans.');
        } finally {
            setLoading(false);
        }
    }

    function resetCheckout() {
        localStorage.removeItem('pos_checkout_cart');
        localStorage.removeItem('pos_checkout_branch_id');
        localStorage.removeItem('pos_checkout_customer_id');
        localStorage.removeItem('pos_checkout_redeemed_points');
        localStorage.removeItem('pos_midtrans_transaction_id');
        navigate('/pos');
    }

    if (isResultPage) {
        const status = result?.status || 'pending';
        const isCompleted = status === 'paid' || status === 'completed';
        const isFailed = ['failed', 'cancelled', 'expired'].includes(status);
        const title = isCompleted
            ? 'Pembayaran Berhasil - PAID / LUNAS'
            : isFailed
                ? 'Pembayaran Gagal'
                : 'Pembayaran Pending';
        const description = isCompleted
            ? `Transaksi ${result?.invoice_number || ''} sudah dibayar.`
            : isFailed
                ? 'Pembayaran dibatalkan, gagal, atau kedaluwarsa.'
                : 'Pembayaran belum diterima. Silakan cek status kembali atau tunggu notifikasi Midtrans.';

        return (
            <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
                <div className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full text-2xl ${
                    isCompleted ? 'bg-emerald-100 text-emerald-700' : isFailed ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                }`}>
                    {isCompleted ? '✓' : isFailed ? '×' : '!'}
                </div>
                <h1 className="mt-4 text-xl font-semibold text-slate-900">{title}</h1>
                <p className="mt-2 text-sm text-slate-500">{description}</p>
                {result?.midtrans_payment_type && (
                    <p className="mt-3 text-xs text-slate-500">
                        Metode: {result.midtrans_payment_type}
                    </p>
                )}
                {isCompleted && (
                    <p className="mt-2 text-xs font-medium text-emerald-700">
                        Poin diperoleh: {result?.points_earned || 0}
                        {result?.points_redeemed > 0 ? ` · Poin ditukar: ${result.points_redeemed}` : ''}
                    </p>
                )}
                <div className="mt-6 flex justify-center gap-3">
                    {!isCompleted && !isFailed && (
                        <button
                            type="button"
                            onClick={() => {
                                const id = localStorage.getItem('pos_midtrans_transaction_id');
                                if (id) refreshTransactionStatus(id);
                            }}
                            className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                        >
                            Cek Status
                        </button>
                    )}
                    {isCompleted && (
                        <button
                            type="button"
                            onClick={() => {
                                const id = localStorage.getItem('pos_midtrans_transaction_id');
                                if (id) navigate(`/transactions/${id}/receipt`);
                            }}
                            className="rounded-lg border border-indigo-600 px-4 py-2 text-sm font-medium text-indigo-700"
                        >
                            Cetak Struk
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={resetCheckout}
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white"
                    >
                        Kembali ke POS
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="border-b border-slate-200 px-5 py-4">
                        <h1 className="text-lg font-semibold text-slate-900">Checkout Pembayaran</h1>
                        <p className="text-sm text-slate-500">Ringkasan pesanan.</p>
                    </div>
                    {cart.length === 0 ? (
                        <div className="px-5 py-12 text-center text-sm text-slate-500">
                            Keranjang checkout kosong.
                        </div>
                    ) : (
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-xs text-slate-500">
                                <tr>
                                    <th className="px-5 py-3">Produk</th>
                                    <th className="px-5 py-3">Jumlah</th>
                                    <th className="px-5 py-3 text-right">Subtotal</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {cart.map((item) => (
                                    <tr key={item.id}>
                                        <td className="px-5 py-4">
                                            <p className="font-medium text-slate-900">{item.name}</p>
                                            <p className="text-xs text-slate-500">{item.sku}</p>
                                        </td>
                                        <td className="px-5 py-4">{item.qty}</td>
                                        <td className="px-5 py-4 text-right font-medium">
                                            {formatRupiah(Number(item.price) * Number(item.qty))}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="text-sm font-semibold text-slate-900">Ringkasan Pembayaran</h2>
                <div className="mt-4 space-y-3 text-sm">
                    <div className="flex justify-between"><span className="text-slate-600">Subtotal</span><span>{formatRupiah(subtotal)}</span></div>
                    {customer && (
                        <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 p-3">
                            <div className="flex items-center justify-between">
                                <span className="font-medium text-slate-800">{customer.name}</span>
                                <span className="text-xs text-indigo-700">{customer.points || 0} poin tersedia</span>
                            </div>
                            <label className="mt-3 block text-xs font-medium text-slate-600">
                                Poin ditukar
                                <input
                                    type="number"
                                    min="0"
                                    max={Math.min(customer.points || 0, Math.round(subtotal))}
                                    value={pointsRedeemed}
                                    onChange={(event) => setPointsRedeemed(Math.max(0, Number(event.target.value || 0)))}
                                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>
                            <p className="mt-1 text-[11px] text-slate-500">1 poin = Rp1</p>
                        </div>
                    )}
                    {availableDiscount > 0 && (
                        <div className="flex justify-between text-emerald-700">
                            <span>Diskon poin</span>
                            <span>-{formatRupiah(availableDiscount)}</span>
                        </div>
                    )}
                    <div className="flex justify-between"><span className="text-slate-600">Pajak ({taxRate}%)</span><span>{formatRupiah(tax)}</span></div>
                    <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-semibold">
                        <span>Total</span><span>{formatRupiah(total)}</span>
                    </div>
                </div>

                {error && (
                    <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                        {error}
                    </div>
                )}

                <button
                    type="button"
                    onClick={payNow}
                    disabled={loading || cart.length === 0}
                    className="mt-5 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {loading ? 'Menyiapkan Pembayaran...' : 'Bayar Sekarang'}
                </button>
            </div>
        </div>
    );
}
