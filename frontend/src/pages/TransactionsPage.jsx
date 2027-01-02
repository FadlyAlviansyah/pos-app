import { useMemo, useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import DataTable from 'react-data-table-component';
import { toast } from 'sonner';
import { SearchIcon } from '../components/Icons';
import ExportExcelButton from '../components/ExportExcelButton';
import { Spinner, TableLoader } from '../components/Loading';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import api from '../lib/api';

const DATA_TABLE_STYLES = {
    table: { style: { minWidth: '640px' } },
    headRow: { style: { backgroundColor: '#f8fafc', minHeight: '44px' } },
    headCells: { style: { color: '#64748b', fontSize: '12px', fontWeight: '600' } },
    rows: { style: { color: '#334155', fontSize: '14px', minHeight: '52px' } },
    pagination: { style: { borderTop: '1px solid #e2e8f0', color: '#64748b', fontSize: '12px' } },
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
    transfer: { text: 'Transfer', className: 'bg-sky-50 text-sky-700' },
    debit: { text: 'Debit', className: 'bg-violet-50 text-violet-700' },
    midtrans: { text: 'Midtrans', className: 'bg-blue-50 text-blue-700' },
};

const STATUS_LABELS = {
    paid: { text: 'Dibayar', className: 'bg-emerald-50 text-emerald-700' },
    completed: { text: 'Selesai', className: 'bg-emerald-50 text-emerald-700' },
    pending: { text: 'Menunggu', className: 'bg-yellow-50 text-yellow-700' },
    cancelled: { text: 'Dibatalkan', className: 'bg-red-50 text-red-700' },
    failed: { text: 'Gagal', className: 'bg-red-50 text-red-700' },
    expired: { text: 'Kedaluwarsa', className: 'bg-slate-100 text-slate-600' },
};

const TYPE_OPTIONS = [
    ['dp_booking', 'DP Booking'],
    ['settlement', 'Pelunasan Layanan'],
    ['mixed', 'Produk & Pelunasan'],
    ['product', 'Produk'],
];

const PAYMENT_METHOD_OPTIONS = [
    ['cash', 'Tunai'],
    ['qris', 'QRIS'],
    ['transfer', 'Transfer'],
    ['debit', 'Debit'],
];

const EDIT_STATUS_OPTIONS = [
    ['completed', 'Selesai'],
    ['cancelled', 'Dibatalkan'],
];

function formatRupiah(value) {
    return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
}

function formatDateTime(value) {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
}

function renderBadge(labels, value) {
    const badge = labels[String(value || '').toLowerCase()];
    if (!badge) return value || '-';

    return (
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
            {badge.text}
        </span>
    );
}

function getTransactionTypeKey(row) {
    const invoice = String(row?.invoice_number || '');
    const items = Array.isArray(row?.items) ? row.items : [];

    if (invoice.startsWith('DP-')) return 'dp_booking';

    const hasBooking = items.some((item) => String(item.sku || '').startsWith('BKG-'));
    const hasProduct = items.some((item) => item.product_id !== null && item.product_id !== undefined);

    if (hasBooking && hasProduct) return 'mixed';
    if (hasBooking) return 'settlement';
    return 'product';
}

function getTransactionTypeBadge(row) {
    const key = getTransactionTypeKey(row);
    const map = {
        dp_booking: { text: 'DP Booking', className: 'bg-amber-50 text-amber-700' },
        mixed: { text: 'Produk & Pelunasan', className: 'bg-indigo-50 text-indigo-700' },
        settlement: { text: 'Pelunasan Layanan', className: 'bg-purple-50 text-purple-700' },
        product: { text: 'Produk', className: 'bg-slate-100 text-slate-700' },
    };
    return map[key];
}

async function fetchApiData(endpoint) {
    const response = await api.get(endpoint);
    return response.data.data || [];
}

function TransactionExpandedRow({ data }) {
    const transaction = data || {};
    const items = Array.isArray(transaction.items) ? transaction.items : [];
    const navigate = useNavigate();

    return (
        <div className="bg-slate-50 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-2">
                <h3 className="text-sm font-semibold text-slate-800">Detail Transaksi</h3>
                <button
                    type="button"
                    onClick={() => navigate(`/transactions/${transaction.id}/receipt`, { state: { from: '/transactions' } })}
                    className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 transition cursor-pointer hover:bg-indigo-50"
                >
                    Cetak Struk
                </button>
            </div>
            <div className="grid gap-2 px-2 pb-3 text-sm sm:grid-cols-2">
                <div className="space-y-1">
                    <p><span className="font-medium text-slate-700">Kasir: </span>{transaction.user?.name || '-'}</p>
                    <p><span className="font-medium text-slate-700">Cabang: </span>{transaction.branch?.name || '-'}</p>
                    {transaction.notes && (
                        <p><span className="font-medium text-slate-700">Catatan: </span>{transaction.notes}</p>
                    )}
                </div>
                <div className="space-y-1">
                    <p><span className="font-medium text-slate-700">Pelanggan: </span>{transaction.customer?.name || '-'}</p>
                    <p><span className="font-medium text-slate-700">Poin Didapatkan: </span>{transaction.points_earned ?? 0}</p>
                    <p><span className="font-medium text-slate-700">Poin Digunakan: </span>{transaction.points_redeemed ?? 0}</p>
                </div>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-100">
                        <tr>
                            <th className="px-4 py-2 text-left text-xs font-medium text-slate-600">Item / Layanan</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-slate-600">Jumlah</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-slate-600">Harga</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-slate-600">Subtotal</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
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
                                <td className="px-4 py-2">{transaction.notes || 'DP Booking Layanan'}</td>
                                <td className="px-4 py-2">1</td>
                                <td className="px-4 py-2">{formatRupiah(transaction.subtotal ?? transaction.total)}</td>
                                <td className="px-4 py-2">{formatRupiah(transaction.subtotal ?? transaction.total)}</td>
                            </tr>
                        )}
                        <tr className="bg-slate-50">
                            <td className="px-4 py-2 font-medium text-slate-700" colSpan="3">Pajak</td>
                            <td className="px-4 py-2">{formatRupiah(transaction.tax)}</td>
                        </tr>
                        {Number(transaction.discount || 0) > 0 && (
                            <tr className="bg-slate-50">
                                <td className="px-4 py-2 font-medium text-slate-700" colSpan="3">Diskon</td>
                                <td className="px-4 py-2 text-rose-600">-{formatRupiah(transaction.discount)}</td>
                            </tr>
                        )}
                        <tr className="bg-slate-100/70">
                            <td className="px-4 py-2 font-semibold text-slate-900" colSpan="3">Total</td>
                            <td className="px-4 py-2 font-semibold text-slate-900">{formatRupiah(transaction.total)}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function RowMenu({ row, onReceipt }) {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState({ top: 0, left: 0 });
    const btnRef = useRef(null);
    const menuRef = useRef(null);

    const toggleMenu = (e) => {
        e.stopPropagation();
        if (!open && btnRef.current) {
            const rect = btnRef.current.getBoundingClientRect();
            const menuWidth = 144; // w-36
            setPos({
                top: rect.bottom + 4,
                left: Math.max(8, rect.right - menuWidth),
            });
        }
        setOpen((o) => !o);
    };

    useEffect(() => {
        if (!open) return;
        const handleClickOutside = (e) => {
            if (
                btnRef.current && !btnRef.current.contains(e.target) &&
                menuRef.current && !menuRef.current.contains(e.target)
            ) {
                setOpen(false);
            }
        };
        const handleClose = () => setOpen(false);

        document.addEventListener('mousedown', handleClickOutside);
        window.addEventListener('scroll', handleClose, true);
        window.addEventListener('resize', handleClose);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            window.removeEventListener('scroll', handleClose, true);
            window.removeEventListener('resize', handleClose);
        };
    }, [open]);

    return (
        <>
            <button
                ref={btnRef}
                type="button"
                onClick={toggleMenu}
                className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Row actions"
            >
                <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                    <circle cx="8" cy="3" r="1.5" />
                    <circle cx="8" cy="8" r="1.5" />
                    <circle cx="8" cy="13" r="1.5" />
                </svg>
            </button>

            {open &&
                createPortal(
                    <div
                        ref={menuRef}
                        style={{ top: pos.top, left: pos.left }}
                        className="fixed z-9999 w-36 rounded-lg border border-slate-200 bg-white py-1 text-sm shadow-lg"
                    >
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setOpen(false);
                                onReceipt(row);
                            }}
                            className="w-full cursor-pointer px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50"
                        >
                            Struk
                        </button>
                    </div>,
                    document.body,
                )}
        </>
    );
}

export default function TransactionsPage({
    title = 'Transaksi',
    subtitle = 'Riwayat transaksi produk, DP booking, dan pelunasan layanan',
    icon: Icon,
}) {
    const { user } = useAuth();
    const navigate = useNavigate();
    const confirm = useConfirm();
    const queryClient = useQueryClient();

    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({});
    const [error, setError] = useState('');

    const {
        data: transactions = [],
        isPending: loading,
        error: queryError,
    } = useQuery({
        queryKey: ['module', '/transactions', user?.business_id],
        queryFn: () => fetchApiData('/transactions'),
    });

    const { data: branches = [] } = useQuery({
        queryKey: ['api-options', '/branches', user?.business_id],
        queryFn: () => fetchApiData('/branches'),
        enabled: Boolean(editing),
        staleTime: 5 * 60_000,
    });

    const { data: customers = [] } = useQuery({
        queryKey: ['api-options', '/customers', user?.business_id],
        queryFn: () => fetchApiData('/customers'),
        enabled: Boolean(editing),
        staleTime: 5 * 60_000,
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, payload }) => api.put(`/transactions/${id}`, payload),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['module', '/transactions'], refetchType: 'all' });
            toast.success('Transaksi berhasil diperbarui.');
            setEditing(null);
            setError('');
        },
        onError: (requestError) => {
            const validation = requestError.response?.data?.errors;
            const message = validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal memperbarui transaksi.';
            setError(message);
            toast.error(message);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => api.delete(`/transactions/${id}`),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['module', '/transactions'], refetchType: 'all' });
            toast.success('Transaksi berhasil dihapus.');
        },
        onError: (requestError) => {
            const message = requestError.response?.data?.message || 'Gagal menghapus transaksi.';
            setError(message);
            toast.error(message);
        },
    });

    const filteredRows = useMemo(() => {
        const term = search.trim().toLowerCase();
        return transactions.filter((row) => {
            const matchesSearch = !term
                || String(row.invoice_number || '').toLowerCase().includes(term)
                || String(row.customer?.name || '').toLowerCase().includes(term)
                || String(row.payment_method || '').toLowerCase().includes(term)
                || String(row.payment_details?.[0]?.payment_type || '').toLowerCase().includes(term)
                || String(row.notes || '').toLowerCase().includes(term);

            const matchesType = !typeFilter || getTransactionTypeKey(row) === typeFilter;
            const matchesStatus = !statusFilter || String(row.status || '').toLowerCase() === statusFilter;

            return matchesSearch && matchesType && matchesStatus;
        });
    }, [transactions, search, typeFilter, statusFilter]);

    function openEdit(row) {
        setEditing(row);
        setError('');
        setForm({
            branch_id: row.branch_id ?? '',
            customer_id: row.customer_id ?? '',
            payment_method: row.payment_method === 'midtrans' ? 'qris' : (row.payment_method || 'cash'),
            discount: row.discount ?? 0,
            tax: row.tax ?? 0,
            paid_amount: row.paid_amount ?? 0,
            status: row.status === 'paid' ? 'completed' : (row.status || 'completed'),
            notes: row.notes ?? '',
        });
    }

    async function handleSave(event) {
        event.preventDefault();
        if (!editing) return;
        setError('');

        const payload = {
            branch_id: form.branch_id ? Number(form.branch_id) : null,
            customer_id: form.customer_id ? Number(form.customer_id) : null,
            payment_method: form.payment_method,
            discount: Number(form.discount || 0),
            tax: Number(form.tax || 0),
            paid_amount: Number(form.paid_amount || 0),
            status: form.status,
            notes: form.notes || null,
        };

        await updateMutation.mutateAsync({ id: editing.id, payload });
    }

    const columns = [
        {
            name: 'No. Struk',
            selector: (row) => row.invoice_number,
            sortable: true,
            wrap: true,
        },
        {
            name: 'Jenis',
            selector: (row) => getTransactionTypeKey(row),
            sortable: true,
            cell: (row) => {
                const badge = getTransactionTypeBadge(row);
                return (
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
                        {badge.text}
                    </span>
                );
            },
        },
        {
            name: 'Tanggal',
            selector: (row) => row.created_at,
            sortable: true,
            wrap: true,
            cell: (row) => formatDateTime(row.created_at),
        },
        {
            name: 'Metode',
            selector: (row) => row.payment_details?.[0]?.payment_type || row.payment_method,
            sortable: true,
            wrap: true,
            cell: (row) => renderBadge(
                METHODE_LABELS,
                row.payment_details?.[0]?.payment_type || row.payment_method,
            ),
        },
        {
            name: 'Total',
            selector: (row) => Number(row.total || 0),
            sortable: true,
            cell: (row) => formatRupiah(row.total),
        },
        {
            name: 'Status',
            selector: (row) => row.status,
            sortable: true,
            cell: (row) => renderBadge(STATUS_LABELS, row.status),
        },
        {
            button: true,
            width: '80px',
            cell: (row) => (
                <RowMenu
                    row={row}
                    onReceipt={(r) => navigate(`/transactions/${r.id}/receipt`, { state: { from: '/transactions' } })}
                />
            ),
        },
    ];

    const exportColumns = useMemo(() => [
        { header: 'No. Struk', value: (row) => row.invoice_number || '-', width: 24 },
        { header: 'Jenis', value: (row) => getTransactionTypeBadge(row).text, width: 20 },
        { header: 'Tanggal', value: (row) => formatDateTime(row.created_at), width: 22 },
        { header: 'Kasir', value: (row) => row.user?.name || '-', width: 18 },
        { header: 'Cabang', value: (row) => row.branch?.name || '-', width: 18 },
        { header: 'Pelanggan', value: (row) => row.customer?.name || '-', width: 20 },
        {
            header: 'Metode',
            value: (row) => {
                const key = row.payment_details?.[0]?.payment_type || row.payment_method;
                return METHODE_LABELS[String(key || '').toLowerCase()]?.text || key || '-';
            },
            width: 24,
        },
        { header: 'Subtotal', value: (row) => Number(row.subtotal ?? row.total ?? 0), width: 15 },
        { header: 'Diskon', value: (row) => Number(row.discount || 0), width: 14 },
        { header: 'Pajak', value: (row) => Number(row.tax || 0), width: 14 },
        { header: 'Total', value: (row) => Number(row.total || 0), width: 15 },
        { header: 'Status', value: (row) => STATUS_LABELS[String(row.status || '').toLowerCase()]?.text || row.status || '-', width: 14 },
        { header: 'Catatan', value: (row) => row.notes || '-', width: 28 },
    ], []);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-start gap-3">
                    {Icon && (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                            <Icon className="h-5 w-5" />
                        </div>
                    )}
                    <div>
                        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
                        <p className="text-sm text-slate-500">{subtitle}</p>
                    </div>
                </div>
                <ExportExcelButton
                    rows={filteredRows}
                    columns={exportColumns}
                    fileName="transaksi"
                    title="Export Data Transaksi"
                    dateField="created_at"
                />
            </div>

            {(error || queryError) && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {error || queryError?.response?.data?.message || 'Gagal memuat data transaksi.'}
                </div>
            )}

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-3">
                    <div className="relative w-full max-w-sm">
                        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Cari nomor struk, pelanggan, atau metode..."
                            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm"
                        />
                    </div>
                    <select
                        value={typeFilter}
                        onChange={(event) => setTypeFilter(event.target.value)}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700"
                    >
                        <option value="">Semua Jenis</option>
                        {TYPE_OPTIONS.map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                    <select
                        value={statusFilter}
                        onChange={(event) => setStatusFilter(event.target.value)}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700"
                    >
                        <option value="">Semua Status</option>
                        {Object.entries(STATUS_LABELS).map(([value, { text }]) => (
                            <option key={value} value={value}>{text}</option>
                        ))}
                    </select>
                    {(search || typeFilter || statusFilter) && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearch('');
                                setTypeFilter('');
                                setStatusFilter('');
                            }}
                            className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
                        >
                            Reset filter
                        </button>
                    )}
                </div>

                <DataTable
                    columns={columns}
                    data={filteredRows}
                    keyField="id"
                    expandableRows
                    expandableRowsComponent={TransactionExpandedRow}
                    pagination
                    paginationPerPage={10}
                    paginationRowsPerPageOptions={[10, 25, 50]}
                    paginationComponentOptions={{
                        rowsPerPageText: 'Baris per halaman',
                        rangeSeparatorText: 'dari',
                    }}
                    progressPending={loading}
                    progressComponent={<TableLoader />}
                    noDataComponent={<div className="px-5 py-12 text-sm text-slate-500">Belum ada data transaksi.</div>}
                    customStyles={DATA_TABLE_STYLES}
                    highlightOnHover
                    responsive
                    fixedHeader
                    fixedHeaderScrollHeight="520px"
                    persistTableHead
                />
            </div>

            {editing && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
                    <form onSubmit={handleSave} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-semibold text-slate-900">
                            Edit Transaksi ({editing.invoice_number})
                        </h3>

                        {error && (
                            <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                {error}
                            </div>
                        )}

                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">Cabang</span>
                                <select
                                    value={form.branch_id}
                                    onChange={(event) => setForm({ ...form, branch_id: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                >
                                    <option value="">Pilih Cabang</option>
                                    {branches.map((branch) => (
                                        <option key={branch.id} value={branch.id}>{branch.name}</option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">Pelanggan</span>
                                <select
                                    value={form.customer_id}
                                    onChange={(event) => setForm({ ...form, customer_id: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                >
                                    <option value="">Tanpa Pelanggan</option>
                                    {customers.map((customer) => (
                                        <option key={customer.id} value={customer.id}>{customer.name}</option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Metode Pembayaran<span className="ml-1 text-red-600">*</span>
                                </span>
                                <select
                                    required
                                    value={form.payment_method}
                                    onChange={(event) => setForm({ ...form, payment_method: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                >
                                    {PAYMENT_METHOD_OPTIONS.map(([value, label]) => (
                                        <option key={value} value={value}>{label}</option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">Status</span>
                                <select
                                    value={form.status}
                                    onChange={(event) => setForm({ ...form, status: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                >
                                    {EDIT_STATUS_OPTIONS.map(([value, label]) => (
                                        <option key={value} value={value}>{label}</option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">Diskon</span>
                                <input
                                    type="number"
                                    min="0"
                                    value={form.discount}
                                    onChange={(event) => setForm({ ...form, discount: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">Pajak</span>
                                <input
                                    type="number"
                                    min="0"
                                    value={form.tax}
                                    onChange={(event) => setForm({ ...form, tax: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label className="sm:col-span-2">
                                <span className="mb-1 block text-xs font-medium text-slate-600">Jumlah Dibayar</span>
                                <input
                                    type="number"
                                    min="0"
                                    value={form.paid_amount}
                                    onChange={(event) => setForm({ ...form, paid_amount: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label className="sm:col-span-2">
                                <span className="mb-1 block text-xs font-medium text-slate-600">Catatan</span>
                                <textarea
                                    rows={3}
                                    value={form.notes}
                                    onChange={(event) => setForm({ ...form, notes: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>
                        </div>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setEditing(null);
                                    setError('');
                                }}
                                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition cursor-pointer hover:bg-slate-100"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={updateMutation.isPending}
                                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition cursor-pointer hover:bg-indigo-700 disabled:opacity-60"
                            >
                                {updateMutation.isPending && <Spinner size="sm" className="text-white" />}
                                {updateMutation.isPending ? 'Menyimpan...' : 'Simpan'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
