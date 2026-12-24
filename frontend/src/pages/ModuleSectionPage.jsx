import { useEffect, useMemo, useState } from 'react';
import { PlusIcon, SearchIcon } from '../components/Icons';
import api from '../lib/api';

const MODULE_CONFIG = {
    transactions: {
        endpoint: '/transactions',
        actionLabel: 'Tambah Transaksi',
        searchPlaceholder: 'Cari nomor struk atau metode pembayaran...',
        columns: [
            ['invoice_number', 'No. Struk'],
            ['created_at', 'Tanggal'],
            ['payment_method', 'Metode'],
            ['total', 'Total'],
            ['status', 'Status'],
        ],
        fields: [
            ['branch_id', 'Cabang', 'select', '/branches'],
            ['customer_id', 'Pelanggan', 'select', '/customers'],
            ['payment_method', 'Metode Pembayaran', 'select', null, [
                ['cash', 'Tunai'], ['qris', 'QRIS'], ['transfer', 'Transfer'], ['debit', 'Debit'],
            ]],
            ['discount', 'Diskon', 'number'],
            ['tax', 'Pajak', 'number'],
            ['paid_amount', 'Jumlah Dibayar', 'number'],
            ['status', 'Status', 'select', null, [['completed', 'Selesai'], ['cancelled', 'Dibatalkan']]],
            ['notes', 'Catatan', 'textarea'],
        ],
    },
    products: {
        endpoint: '/products',
        actionLabel: 'Tambah Produk',
        searchPlaceholder: 'Cari nama produk atau SKU...',
        columns: [
            ['sku', 'SKU'], ['name', 'Nama Produk'], ['category.name', 'Kategori'],
            ['price', 'Harga'], ['stock', 'Stok'], ['is_active', 'Status'],
        ],
        fields: [
            ['sku', 'SKU', 'text'],
            ['name', 'Nama Produk', 'text'],
            ['category_id', 'Kategori', 'select', '/categories'],
            ['price', 'Harga', 'number'],
            ['stock', 'Stok', 'number'],
            ['min_stock', 'Stok Minimum', 'number'],
            ['is_active', 'Aktif', 'checkbox'],
        ],
    },
    categories: {
        endpoint: '/categories',
        actionLabel: 'Tambah Kategori',
        searchPlaceholder: 'Cari nama kategori...',
        columns: [
            ['name', 'Nama Kategori'], ['slug', 'Slug'], ['products_count', 'Jumlah Produk'],
        ],
        fields: [
            ['name', 'Nama Kategori', 'text'],
            ['slug', 'Slug', 'text'],
        ],
    },
    inventory: {
        endpoint: '/stocks',
        actionLabel: 'Catat Stok',
        searchPlaceholder: 'Cari produk atau SKU...',
        columns: [
            ['product.sku', 'SKU'], ['product.name', 'Produk'],
            ['quantity', 'Perubahan'], ['stock_before', 'Stok Sebelum'],
            ['stock_after', 'Stok Sesudah'], ['created_at', 'Tanggal'],
        ],
        fields: [
            ['product_id', 'Produk', 'select', '/products'],
            ['branch_id', 'Cabang', 'select', '/branches'],
            ['quantity', 'Perubahan Stok', 'number'],
        ],
    },
    customers: {
        endpoint: '/customers',
        actionLabel: 'Tambah Pelanggan',
        searchPlaceholder: 'Cari nama, email, atau nomor telepon...',
        columns: [
            ['name', 'Nama'], ['phone', 'Telepon'], ['email', 'Email'],
            ['points', 'Poin'], ['transactions_count', 'Jumlah Transaksi'],
        ],
        fields: [
            ['name', 'Nama', 'text'],
            ['phone', 'No. Telepon', 'text'],
            ['email', 'Email', 'email'],
            ['address', 'Alamat', 'textarea'],
            ['points', 'Poin', 'number'],
        ],
    },
    users: {
        endpoint: '/users',
        actionLabel: 'Tambah Pengguna',
        searchPlaceholder: 'Cari nama atau email pengguna...',
        columns: [
            ['name', 'Nama'], ['email', 'Email'], ['role', 'Role'],
            ['branch.name', 'Cabang'],
        ],
        fields: [
            ['name', 'Nama', 'text'],
            ['email', 'Email', 'email'],
            ['password', 'Password', 'password'],
            ['role', 'Role', 'select', null, [
                ['staff', 'Staff'], ['manager', 'Manager'], ['owner', 'Owner'], ['admin', 'Admin'],
            ]],
            ['business_id', 'Bisnis', 'select', '/businesses'],
            ['branch_id', 'Cabang', 'select', '/branches'],
        ],
    },
};

function getValue(row, path) {
    return path.split('.').reduce((value, key) => value?.[key], row);
}

function formatValue(key, value) {
    if (value === null || value === undefined || value === '') return '-';
    if (key === 'price' || key === 'total') {
        return `Rp ${Number(value).toLocaleString('id-ID')}`;
    }
    if (key === 'is_active') return value ? 'Aktif' : 'Nonaktif';
    if (key === 'status') return String(value).toLowerCase() === 'completed' ? 'Selesai' : String(value);
    if (key === 'created_at') return new Date(value).toLocaleString('id-ID');
    return String(value);
}

export default function ModuleSectionPage({ pageId, title, subtitle, icon: Icon }) {
    const config = MODULE_CONFIG[pageId];
    const [rows, setRows] = useState([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({});
    const [options, setOptions] = useState({});

    async function loadRows() {
        if (!config) return;
        setLoading(true);
        setError('');
        try {
            const response = await api.get(config.endpoint);
            setRows(response.data.data || []);
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Gagal memuat data.');
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadRows();
        setSearch('');
        setOptions({});
    }, [pageId]);

    const filteredRows = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return rows;
        return rows.filter((row) => JSON.stringify(row).toLowerCase().includes(term));
    }, [rows, search]);

    async function openModal(row = null) {
        setEditing(row);
        setForm(row ? { ...row } : {});
        setError('');

        const endpoints = [...new Set(config.fields.map((field) => field[3]).filter(Boolean))];
        await Promise.all(endpoints.map(async (endpoint) => {
            try {
                const response = await api.get(endpoint);
                setOptions((current) => ({ ...current, [endpoint]: response.data.data || [] }));
            } catch {
                setOptions((current) => ({ ...current, [endpoint]: [] }));
            }
        }));
        setModalOpen(true);
    }

    async function saveRow(event) {
        event.preventDefault();
        setError('');

        const payload = {};
        config.fields.forEach(([key, , type]) => {
            if (form[key] === '' || form[key] === undefined || form[key] === null) return;
            if (type === 'checkbox') payload[key] = Boolean(form[key]);
            else if (type === 'number') payload[key] = Number(form[key]);
            else payload[key] = form[key];
        });

        try {
            if (editing) await api.put(`${config.endpoint}/${editing.id}`, payload);
            else await api.post(config.endpoint, payload);
            setModalOpen(false);
            await loadRows();
        } catch (requestError) {
            const validation = requestError.response?.data?.errors;
            setError(validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal menyimpan data.');
        }
    }

    async function deleteRow(row) {
        if (!window.confirm(`Hapus data ${row.name || row.invoice_number || `#${row.id}`}?`)) return;
        try {
            await api.delete(`${config.endpoint}/${row.id}`);
            await loadRows();
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Gagal menghapus data.');
        }
    }

    if (pageId === 'settings') {
        return <SettingsPage title={title} subtitle={subtitle} Icon={Icon} />;
    }
    if (pageId === 'reports') {
        return <ReportsPage title={title} subtitle={subtitle} Icon={Icon} />;
    }
    if (!config) {
        return (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Modul {title} belum memiliki tabel data API.
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <Icon className="h-5 w-5" />
                    </div>
                    <div><h2 className="text-base font-semibold text-slate-900">{title}</h2><p className="text-sm text-slate-500">{subtitle}</p></div>
                </div>
                <button type="button" onClick={() => openModal()} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
                    <PlusIcon className="h-4 w-4" />{config.actionLabel}
                </button>
            </div>

            {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                {config.searchPlaceholder && (
                    <div className="flex border-b border-slate-200 px-5 py-4">
                        <div className="relative w-full max-w-sm">
                            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={config.searchPlaceholder} className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm" />
                        </div>
                    </div>
                )}
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left text-sm">
                        <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                            <tr>{config.columns.map(([, label]) => <th key={label} className="px-5 py-3">{label}</th>)}<th className="px-5 py-3 text-right">Aksi</th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan={config.columns.length + 1} className="px-5 py-10 text-center text-slate-500">Memuat data...</td></tr>
                            ) : filteredRows.length === 0 ? (
                                <tr><td colSpan={config.columns.length + 1} className="px-5 py-12 text-center text-slate-500">Belum ada data.</td></tr>
                            ) : filteredRows.map((row) => (
                                <tr key={row.id} className="hover:bg-slate-50/70">
                                    {config.columns.map(([key, label]) => (
                                        <td key={key} className="px-5 py-3 text-slate-700">{formatValue(key, getValue(row, key))}</td>
                                    ))}
                                    <td className="px-5 py-3 text-right">
                                        <button type="button" onClick={() => openModal(row)} className="mr-3 text-xs font-medium text-indigo-600 hover:text-indigo-800">Edit</button>
                                        <button type="button" onClick={() => deleteRow(row)} className="text-xs font-medium text-rose-600 hover:text-rose-800">Hapus</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
                    <form onSubmit={saveRow} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-semibold text-slate-900">{editing ? `Edit ${title}` : config.actionLabel}</h3>
                        {error && <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            {config.fields.map(([key, label, type, endpoint, choices]) => (
                                <label key={key} className={type === 'textarea' ? 'sm:col-span-2' : ''}>
                                    <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
                                    {type === 'select' ? (
                                        <select value={form[key] ?? ''} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                                            <option value="">Pilih {label}</option>
                                            {(endpoint ? (options[endpoint] || []) : choices || []).map((choice) => {
                                                const [value, text] = endpoint ? [choice.id, choice.name || choice.invoice_number || choice.code] : choice;
                                                return <option key={value} value={value}>{text}</option>;
                                            })}
                                        </select>
                                    ) : type === 'textarea' ? (
                                        <textarea rows={3} value={form[key] ?? ''} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                                    ) : type === 'checkbox' ? (
                                        <input type="checkbox" checked={Boolean(form[key] ?? true)} onChange={(event) => setForm({ ...form, [key]: event.target.checked })} className="mt-2 h-4 w-4" />
                                    ) : (
                                        <input type={type} value={form[key] ?? ''} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                                    )}
                                </label>
                            ))}
                        </div>
                        <div className="mt-6 flex justify-end gap-3">
                            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700">Batal</button>
                            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white">Simpan</button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

function SettingsPage({ title, subtitle, Icon }) {
    const [form, setForm] = useState({});
    const [message, setMessage] = useState('');

    useEffect(() => {
        api.get('/settings').then((response) => setForm(response.data.data)).catch(() => setMessage('Gagal memuat pengaturan.'));
    }, []);

    async function submit(event) {
        event.preventDefault();
        try {
            await api.put('/settings', form);
            setMessage('Pengaturan berhasil disimpan.');
        } catch (requestError) {
            setMessage(requestError.response?.data?.message || 'Gagal menyimpan pengaturan.');
        }
    }

    return (
        <form onSubmit={submit} className="space-y-6">
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-5"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600"><Icon className="h-5 w-5" /></div><div><h2 className="text-base font-semibold">{title}</h2><p className="text-sm text-slate-500">{subtitle}</p></div></div>
            {message && <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">{message}</div>}
            <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="font-semibold">Informasi Toko</h3>
                    <label className="block text-xs font-medium text-slate-600">Nama Toko<input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={form.store_name ?? ''} onChange={(event) => setForm({ ...form, store_name: event.target.value })} /></label>
                    <label className="block text-xs font-medium text-slate-600">Alamat<textarea rows={3} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={form.store_address ?? ''} onChange={(event) => setForm({ ...form, store_address: event.target.value })} /></label>
                    <label className="block text-xs font-medium text-slate-600">Nomor Telepon<input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={form.store_phone ?? ''} onChange={(event) => setForm({ ...form, store_phone: event.target.value })} /></label>
                </div>
                <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="font-semibold">Pajak & Struk</h3>
                    <label className="block text-xs font-medium text-slate-600">Tarif PPN (%)<input type="number" min="0" max="100" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={form.tax_rate ?? ''} onChange={(event) => setForm({ ...form, tax_rate: Number(event.target.value) })} /></label>
                    <label className="block text-xs font-medium text-slate-600">Footer Struk<input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={form.receipt_footer ?? ''} onChange={(event) => setForm({ ...form, receipt_footer: event.target.value })} /></label>
                </div>
            </div>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white">Simpan Pengaturan</button>
        </form>
    );
}

function ReportsPage({ title, subtitle, Icon }) {
    const [summary, setSummary] = useState(null);
    useEffect(() => {
        api.get('/reports/summary').then((response) => setSummary(response.data.data)).catch(() => setSummary(null));
    }, []);

    const cards = summary ? [
        ['Jumlah Transaksi', summary.transaction_count],
        ['Omzet Kotor', `Rp ${Number(summary.gross_revenue).toLocaleString('id-ID')}`],
        ['Diskon', `Rp ${Number(summary.discount).toLocaleString('id-ID')}`],
        ['Omzet Bersih', `Rp ${Number(summary.net_revenue).toLocaleString('id-ID')}`],
        ['Omzet Hari Ini', `Rp ${Number(summary.today_revenue).toLocaleString('id-ID')}`],
    ] : [];

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-5"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600"><Icon className="h-5 w-5" /></div><div><h2 className="text-base font-semibold">{title}</h2><p className="text-sm text-slate-500">{subtitle}</p></div></div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {cards.map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-xl font-semibold text-slate-900">{value}</p></div>)}
            </div>
        </div>
    );
}
