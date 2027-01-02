import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { PageLoader } from '../components/Loading';
import api from '../lib/api';

function formatRupiah(value) {
    return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
}

function formatDateTime(value) {
    if (!value) return '-';
    return new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'medium',
    }).format(new Date(value));
}

const PAYMENT_LABELS = {
    cash: 'Tunai',
    qris: 'QRIS',
    transfer: 'Transfer',
    debit: 'Debit',
    midtrans: 'Midtrans',
};

export default function ReceiptPage() {
    const { transactionId } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const backPath = location.state?.from || '/pos';
    const [transaction, setTransaction] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [paperWidth, setPaperWidth] = useState('80');
    const [setting, setSetting] = useState(null);
    const printStarted = useRef(false);

    useEffect(() => {
        let active = true;

        Promise.all([
            api.get(`/transactions/${transactionId}`),
            api.get('/settings'),
        ])
            .then(([transactionResponse, settingResponse]) => {
                if (active) {
                    setTransaction(transactionResponse.data.data);
                    setSetting(settingResponse.data.data);
                }
            })
            .catch((requestError) => {
                if (active) {
                    setError(requestError.response?.data?.message || 'Struk transaksi tidak dapat dimuat.');
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [transactionId]);

    const paymentMethod = useMemo(() => {
        if (!transaction) return '-';
        const paymentDetail = transaction.payment_details?.[0];
        const method = paymentDetail?.payment_type || transaction.payment_method;
        return PAYMENT_LABELS[method] || method || '-';
    }, [transaction]);

    useEffect(() => {
        if (!transaction || printStarted.current) return;

        printStarted.current = true;
        const timer = window.setTimeout(() => window.print(), 300);

        return () => window.clearTimeout(timer);
    }, [transaction]);

    if (loading) {
        return <PageLoader label="Memuat struk..." />;
    }

    if (error) {
        return (
            <div className="mx-auto max-w-md p-8 text-center">
                <p className="mb-4 text-sm text-red-600">{error}</p>
                <button type="button" onClick={() => navigate(backPath)} className="rounded-lg border px-4 py-2 text-sm">
                    Kembali
                </button>
            </div>
        );
    }

    if (!transaction) return null;

    const storeName =
        transaction.branch?.business?.name
        || setting?.business?.name
        || 'Toko';

    return (
        <>
            <style>{`
                .receipt-toolbar,
                .receipt-toolbar * {
                    box-sizing: border-box;
                }

                .receipt-toolbar {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    width: 100%;
                    max-width: 800px;
                    margin: 24px auto 12px;
                }

                .receipt-width-switch {
                    display: flex;
                    gap: 6px;
                }

                .receipt-action {
                    border: 1px solid #cbd5e1;
                    background: #fff;
                    color: #334155;
                    border-radius: 8px;
                    padding: 8px 12px;
                    font-size: 13px;
                    cursor: pointer;
                }

                .receipt-action.primary {
                    border-color: #4f46e5;
                    background: #4f46e5;
                    color: #fff;
                }

                .receipt {
                    box-sizing: border-box;
                    width: 80mm;
                    margin: 0 auto 32px;
                    padding: 8mm 6mm;
                    background: #fff;
                    color: #000;
                    font-family: 'Courier New', Courier, monospace;
                    font-size: 12px;
                    line-height: 1.35;
                    white-space: normal;
                }

                .receipt[data-width="58"] {
                    width: 58mm;
                    font-size: 11px;
                    padding: 5mm 3mm;
                }

                .receipt-center {
                    text-align: center;
                }

                .receipt-store {
                    font-size: 15px;
                    font-weight: bold;
                }

                .receipt-dashed {
                    border-top: 1px dashed #000;
                    margin: 7px 0;
                }

                .receipt-row {
                    display: flex;
                    justify-content: space-between;
                    gap: 8px;
                    margin: 3px 0;
                }

                .receipt-label {
                    flex: 0 0 auto;
                }

                .receipt-value {
                    text-align: right;
                    min-width: 0;
                }

                .receipt-item-name {
                    font-weight: bold;
                    margin-top: 5px;
                }

                .receipt-item-detail {
                    display: flex;
                    justify-content: space-between;
                    gap: 6px;
                }

                @media print {
                    @page {
                        margin: 0;
                    }

                    html, body, #root {
                        width: auto !important;
                        min-height: 0 !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #fff !important;
                    }

                    .receipt-toolbar,
                    nav,
                    aside,
                    header {
                        display: none !important;
                    }

                    .receipt {
                        width: 80mm;
                        margin: 0;
                        padding: 8mm 6mm;
                        break-inside: avoid;
                    }

                    .receipt[data-width="58"] {
                        width: 58mm;
                        padding: 5mm 3mm;
                    }
                }
            `}</style>

            <div className="receipt-toolbar">
                <button type="button" onClick={() => navigate(backPath)} className="receipt-action">
                    Kembali
                </button>
                <div className="receipt-width-switch">
                    <button
                        type="button"
                        onClick={() => setPaperWidth('58')}
                        className={`receipt-action ${paperWidth === '58' ? 'primary' : ''}`}
                    >
                        58 mm
                    </button>
                    <button
                        type="button"
                        onClick={() => setPaperWidth('80')}
                        className={`receipt-action ${paperWidth === '80' ? 'primary' : ''}`}
                    >
                        80 mm
                    </button>
                    <button type="button" onClick={() => window.print()} className="receipt-action primary">
                        Cetak Struk
                    </button>
                </div>
            </div>

            <main className="receipt" data-width={paperWidth}>
                <div className="receipt-center receipt-store">{storeName}</div>
                <div className="receipt-dashed"></div>

                <div className="receipt-row">
                    <span className="receipt-label">No. Invoice</span>
                    <span className="receipt-value">{transaction.invoice_number}</span>
                </div>
                <div className="receipt-row">
                    <span className="receipt-label">Tanggal</span>
                    <span className="receipt-value">{formatDateTime(transaction.created_at)}</span>
                </div>
                <div className="receipt-row">
                    <span className="receipt-label">Kasir</span>
                    <span className="receipt-value">{transaction.user?.name || '-'}</span>
                </div>
                {transaction.customer?.name && (
                    <div className="receipt-row">
                        <span className="receipt-label">Pelanggan</span>
                        <span className="receipt-value">{transaction.customer.name}</span>
                    </div>
                )}

                <div className="receipt-dashed"></div>

                {(transaction.items || []).map((item) => (
                    <div key={item.id}>
                        <div className="receipt-item-name">{item.product_name}</div>
                        <div className="receipt-item-detail">
                            <span>{item.quantity} x {formatRupiah(item.price)}</span>
                            <span>{formatRupiah(item.subtotal)}</span>
                        </div>
                    </div>
                ))}

                <div className="receipt-dashed"></div>

                <div className="receipt-row">
                    <span>Subtotal</span>
                    <span>{formatRupiah(transaction.subtotal)}</span>
                </div>
                {Number(transaction.discount || 0) > 0 && (
                    <div className="receipt-row">
                        <span>Diskon</span>
                        <span>-{formatRupiah(transaction.discount)}</span>
                    </div>
                )}
                {Number(transaction.tax || 0) > 0 && (
                    <div className="receipt-row">
                        <span>Pajak</span>
                        <span>{formatRupiah(transaction.tax)}</span>
                    </div>
                )}

                <div className="receipt-dashed"></div>

                <div className="receipt-row" style={{ fontWeight: 'bold' }}>
                    <span>Total</span>
                    <span>{formatRupiah(transaction.total)}</span>
                </div>
                <div className="receipt-row">
                    <span>Bayar</span>
                    <span>{formatRupiah(transaction.paid_amount)}</span>
                </div>
                <div className="receipt-row">
                    <span>Kembali</span>
                    <span>{formatRupiah(transaction.change_amount)}</span>
                </div>
                <div className="receipt-row">
                    <span>Metode</span>
                    <span>{paymentMethod}</span>
                </div>

                <div className="receipt-dashed"></div>
                <div className="receipt-center">Terima kasih telah berbelanja!</div>
            </main>
        </>
    );
}
