import ModulePage from './ModulePage';
import { useNavigate } from 'react-router-dom';

function formatRupiah(value) {
    return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
}

function getTransactionType(row) {
    const invoice = String(row?.invoice_number || '');
    const items = Array.isArray(row?.items) ? row.items : [];

    if (invoice.startsWith('DP-')) {
        return { text: 'DP Booking', className: 'bg-amber-50 text-amber-700' };
    }

    const hasBooking = items.some((item) => String(item.sku || '').startsWith('BKG-'));
    const hasProduct = items.some((item) => item.product_id !== null && item.product_id !== undefined);

    if (hasBooking && hasProduct) {
        return { text: 'Produk & Pelunasan', className: 'bg-indigo-50 text-indigo-700' };
    }

    if (hasBooking) {
        return { text: 'Pelunasan Layanan', className: 'bg-purple-50 text-purple-700' };
    }

    return { text: 'Produk', className: 'bg-slate-100 text-slate-700' };
}

function TransactionExpandedRow({ data }) {
    const transactions = data || {};
    const items = Array.isArray(transactions.items) ? transactions.items : [];
    const navigate = useNavigate();

    return (
        <div className="p-4 bg-gray-50">
            <div className="mb-2 flex items-center justify-between px-4">
                <h3 className="text-md font-semibold">Detail Transaksi</h3>
                <button
                    type="button"
                    onClick={() => navigate(`/transactions/${transactions.id}/receipt`)}
                    className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                    Cetak Struk
                </button>
            </div>
            <div className="px-4 py-2 grid grid-cols-6">
                <div className="mb-2 lg:col-span-3">
                    <p className="text-sm"><span className="font-semibold">Kasir: </span>{transactions.user?.name || '-'}</p>
                    <p className="text-sm"><span className="font-semibold">Cabang: </span>{transactions.branch ? transactions.branch.name : '-'}</p>
                    {transactions.notes && (
                        <p className="text-sm"><span className="font-semibold">Catatan: </span>{transactions.notes}</p>
                    )}
                </div>
                <div className="mb-2 lg:col-span-3">
                    <p className="text-sm"><span className="font-semibold">Pelanggan: </span>{transactions.customer ? transactions.customer.name : '-'}</p>
                    <p className="text-sm"><span className="font-semibold">Poin Yang Didapatkan: </span>{transactions.points_earned ?? 0}</p>
                    <p className="text-sm"><span className="font-semibold">Poin Yang Digunakan: </span>{transactions.points_redeemed ?? 0}</p>
                </div>
            </div>
            <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-100">
                    <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-700">Item / Layanan</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-700">Jumlah</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-700">Harga</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-700">Subtotal</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-sm">
                    {items.length > 0 ? (
                        items.map((item) => (
                            <tr key={item.id}>
                                <td className="px-4 py-2">{item.product_name}</td>
                                <td className="px-4 py-2">{item.quantity}</td>
                                <td className="px-4 py-2">{formatRupiah(item.price)}</td>
                                <td className="px-4 py-2">{formatRupiah(item.subtotal)}</td>
                            </tr>
                        ))
                    ) : (
                        <tr>
                            <td className="px-4 py-2">{transactions.notes || 'DP Booking Layanan'}</td>
                            <td className="px-4 py-2">1</td>
                            <td className="px-4 py-2">{formatRupiah(transactions.subtotal ?? transactions.total)}</td>
                            <td className="px-4 py-2">{formatRupiah(transactions.subtotal ?? transactions.total)}</td>
                        </tr>
                    )}
                    <tr className="bg-gray-100">
                        <td className="px-4 py-2 font-semibold" colSpan="3">Pajak</td>
                        <td className="px-4 py-2">{formatRupiah(transactions.tax)}</td>
                    </tr>
                    <tr className="">
                        <td className="px-4 py-2 font-semibold" colSpan="3">Total</td>
                        <td className="px-4 py-2 font-semibold">{formatRupiah(transactions.total)}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    ); 
}   


const CONFIG = {
    endpoint: '/transactions',
    searchPlaceholder: 'Cari nomor struk atau metode pembayaran...',
    expandableRowsComponent: TransactionExpandedRow,
    columns: [
        ['invoice_number', 'No. Struk'],
        [
            'invoice_number',
            'Jenis',
            (value, row) => {
                const badge = getTransactionType(row);
                return (
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
                        {badge.text}
                    </span>
                );
            },
        ],
        ['created_at', 'Tanggal'],
        [
            'payment_details.0.payment_type',
            'Metode',
            (value, row) => renderBadge(
                METHODE_LABELS,
                value || row.payment_method,
            ),
        ],
        ['total', 'Total', (value) => formatRupiah(value)],
        ['status', 'Status', (value) => renderBadge(STATUS_LABELS, value)],
    ],
    fields: [
        ['branch_id', 'Cabang', 'select', '/branches'],
        ['customer_id', 'Pelanggan', 'select', '/customers'],
        ['payment_method', 'Metode Pembayaran', 'select', null, [
            ['cash', 'Tunai'], ['qris', 'QRIS'], ['transfer', 'Transfer'], ['debit', 'Debit'],
        ], true],
        ['discount', 'Diskon', 'number'],
        ['tax', 'Pajak', 'number'],
        ['paid_amount', 'Jumlah Dibayar', 'number'],
        ['status', 'Status', 'select', null, [['completed', 'Selesai'], ['cancelled', 'Dibatalkan']]],
        ['notes', 'Catatan', 'textarea'],
    ],
};

const METHODE_LABELS = {
    qris: { text: 'Midtrans - QRIS', className: 'bg-blue-50 text-blue-700' },
    bank_transfer: { text: 'Midtrans - Transfer Bank', className: 'bg-blue-50 text-blue-700' },
    credit_card: { text: 'Midtrans - Kartu Kredit', className: 'bg-blue-50 text-blue-700' },
    ovo: { text: 'Midtrans - OVO', className: 'bg-blue-50 text-blue-700' },
    cstore: { text: 'Midtrans - Alfamart / Indomaret', className: 'bg-blue-50 text-blue-700' },
    akulaku: { text: 'Midtrans - Akulaku', className: 'bg-blue-50 text-blue-700' },
    gopay: { text: 'Midtrans - GoPay', className: 'bg-blue-50 text-blue-700' },
    shopeepay: { text: 'Midtrans - ShopeePay', className: 'bg-blue-50 text-blue-700' },
    dana: { text: 'Midtrans - DANA', className: 'bg-blue-50 text-blue-700' },
    bca_va: { text: 'Midtrans - BCA Virtual Account', className: 'bg-blue-50 text-blue-700' },
    bni_va: { text: 'Midtrans - BNI Virtual Account', className: 'bg-blue-50 text-blue-700' },
    bri_va: { text: 'Midtrans - BRI Virtual Account', className: 'bg-blue-50 text-blue-700' },
    mandiri_va: { text: 'Midtrans - Mandiri Virtual Account', className: 'bg-blue-50 text-blue-700' },
    permata_va: { text: 'Midtrans - Permata Virtual Account', className: 'bg-blue-50 text-blue-700' },
    bsi_va: { text: 'Midtrans - BSI Virtual Account', className: 'bg-blue-50 text-blue-700' },
    bca_klikpay: { text: 'Midtrans - BCA KlikPay', className: 'bg-blue-50 text-blue-700' },
    bca_klikbca: { text: 'Midtrans - KlikBCA', className: 'bg-blue-50 text-blue-700' },
    bri_epay: { text: 'Midtrans - BRI E-Pay', className: 'bg-blue-50 text-blue-700' },
    danamon_online: { text: 'Midtrans - Danamon Online Banking', className: 'bg-blue-50 text-blue-700' },
    credit_card_3ds: { text: 'Midtrans - Kartu Kredit 3DS', className: 'bg-blue-50 text-blue-700' },
    gopay_qr: { text: 'Midtrans - GoPay QR', className: 'bg-blue-50 text-blue-700' },
    shopeepay_qr: { text: 'Midtrans - ShopeePay QR', className: 'bg-blue-50 text-blue-700' },
    dana_qr: { text: 'Midtrans - DANA QR', className: 'bg-blue-50 text-blue-700' },
    cash: { text: 'Tunai', className: 'bg-green-50 text-green-700' },
};

const STATUS_LABELS = {
    paid: { text: 'Dibayar', className: 'bg-emerald-50 text-emerald-700'},
    pending: { text: 'Menunggu', className: 'bg-yellow-50 text-yellow-700' },
    cancelled: { text: 'Dibatalkan', className: 'bg-red-50 text-red-700' },
};

function renderBadge(labels, value) {
    const badge = labels[String(value).toLowerCase()];
    if (!badge) return value || '-';

    return (
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
            {badge.text}
        </span>
    );
}

export default function TransactionsPage(props) {
    return <ModulePage config={CONFIG} {...props} />;
}
