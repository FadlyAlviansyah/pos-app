import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import DataTable from 'react-data-table-component';
import { toast } from 'sonner';
import ExportExcelButton from '../components/ExportExcelButton';
import { PlusIcon, SearchIcon } from '../components/Icons';
import { Spinner, TableLoader } from '../components/Loading';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import api from '../lib/api';

const DATA_TABLE_STYLES = {
    table: { style: { minWidth: '540px' } },
    headRow: { style: { backgroundColor: '#f8fafc', minHeight: '44px' } },
    headCells: { style: { color: '#64748b', fontSize: '12px', fontWeight: '600' } },
    rows: { style: { color: '#334155', fontSize: '14px', minHeight: '52px' } },
    pagination: { style: { borderTop: '1px solid #e2e8f0', color: '#64748b', fontSize: '12px' } },
};

function formatRupiah(value) {
    return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
}

async function fetchApiData(endpoint) {
    const response = await api.get(endpoint);
    return response.data.data || [];
}

function ProductBranchesExpandedRow({ data }) {
    const branchStocks = data.branch_stocks || [];

    return (
        <div className="bg-slate-50 px-6 py-4">
            <h4 className="mb-3 text-sm font-semibold text-slate-900">Stok Per Cabang</h4>
            {branchStocks.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada stok cabang untuk produk ini.</p>
            ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                        <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                            <tr>
                                <th className="px-4 py-2.5">Kode</th>
                                <th className="px-4 py-2.5">Cabang</th>
                                <th className="px-4 py-2.5 text-right">Stok</th>
                                <th className="px-4 py-2.5 text-right">Min. Stok</th>
                                <th className="px-4 py-2.5 text-right">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {branchStocks.map((entry) => {
                                const isOut = entry.stock <= 0;
                                const isLow = !isOut && entry.stock <= entry.min_stock;

                                return (
                                    <tr key={entry.id} className="hover:bg-slate-50">
                                        <td className="px-4 py-2.5 text-xs text-slate-500">{entry.branch_code || '-'}</td>
                                        <td className="px-4 py-2.5 font-medium text-slate-800">{entry.branch_name || '-'}</td>
                                        <td className="px-4 py-2.5 text-right font-semibold">{entry.stock}</td>
                                        <td className="px-4 py-2.5 text-right text-slate-500">{entry.min_stock}</td>
                                        <td className="px-4 py-2.5 text-right">
                                            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                                                isOut
                                                    ? 'bg-rose-50 text-rose-700'
                                                    : isLow
                                                        ? 'bg-amber-50 text-amber-700'
                                                        : 'bg-emerald-50 text-emerald-700'
                                            }`}>
                                                {isOut ? 'Habis' : isLow ? 'Menipis' : 'Aman'}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

function RowMenu({ row, onEdit, onDelete }) {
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
                                onEdit(row);
                            }}
                            className="w-full cursor-pointer px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50"
                        >
                            Edit
                        </button>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setOpen(false);
                                onDelete(row);
                            }}
                            className="w-full cursor-pointer px-3 py-1.5 text-left text-rose-600 hover:bg-rose-50"
                        >
                            Hapus
                        </button>
                    </div>,
                    document.body,
                )}
        </>
    );
}

const INITIAL_FORM = {
    sku: '',
    name: '',
    category_id: '',
    price: '',
    branch_id: '',
    stock: '',
    min_stock: 5,
    is_active: true,
};

const INITIAL_STOCK_FORM = {
    branch_id: '',
    type: 'in',
    quantity: '',
    notes: '',
};

export default function ProductsPage({
    title = 'Produk',
    subtitle = 'Kelola daftar produk, SKU/barcode, harga jual, dan ketersediaan.',
    icon: Icon,
}) {
    const { user } = useAuth();
    const confirm = useConfirm();
    const queryClient = useQueryClient();
    const isBranchStaff = ['manager', 'staff'].includes(user?.role);

    const [search, setSearch] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(INITIAL_FORM);
    const [stockProduct, setStockProduct] = useState(null);
    const [stockForm, setStockForm] = useState(INITIAL_STOCK_FORM);
    const [error, setError] = useState('');

    useEffect(() => {
        if (modalOpen || stockProduct) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [modalOpen, stockProduct]);

    const {
        data: products = [],
        isPending: loading,
        error: queryError,
    } = useQuery({
        queryKey: ['module', '/products', user?.business_id],
        queryFn: () => fetchApiData('/products'),
    });

    const { data: categories = [] } = useQuery({
        queryKey: ['api-options', '/categories', user?.business_id],
        queryFn: () => fetchApiData('/categories'),
        enabled: modalOpen,
        staleTime: 5 * 60_000,
    });

    const { data: branches = [] } = useQuery({
        queryKey: ['api-options', '/branches', user?.business_id],
        queryFn: () => fetchApiData('/branches'),
        enabled: modalOpen || Boolean(stockProduct),
        staleTime: 5 * 60_000,
    });

    const saveMutation = useMutation({
        mutationFn: async ({ editingRow, payload }) => {
            if (editingRow) {
                await api.put(`/products/${editingRow.id}`, payload);
            } else {
                await api.post('/products', payload);
            }
        },
        onSuccess: async (_data, variables) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', '/products'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['api-options', '/products'], refetchType: 'all' }),
            ]);
            toast.success(variables.editingRow ? 'Produk berhasil diperbarui.' : 'Produk berhasil ditambahkan.');
            setModalOpen(false);
        },
        onError: (requestError) => {
            const validation = requestError.response?.data?.errors;
            const message = validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal menyimpan produk.';
            setError(message);
            toast.error(message);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => api.delete(`/products/${id}`),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', '/products'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['api-options', '/products'], refetchType: 'all' }),
            ]);
            toast.success('Produk berhasil dihapus.');
        },
        onError: (requestError) => {
            const message = requestError.response?.data?.message || 'Gagal menghapus produk.';
            setError(message);
            toast.error(message);
        },
    });

    const stockMutation = useMutation({
        mutationFn: (payload) => api.post('/stocks', payload),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', '/products'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['api-options', '/products'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['inventory-balances'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['inventory-movements'], refetchType: 'all' }),
            ]);
            toast.success('Stok berhasil diperbarui.');
            setStockProduct(null);
        },
        onError: (requestError) => {
            const validation = requestError.response?.data?.errors;
            const message = validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal mengatur stok.';
            setError(message);
            toast.error(message);
        },
    });

    const filteredRows = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return products;
        return products.filter((row) =>
            String(row.name || '').toLowerCase().includes(term)
            || String(row.sku || '').toLowerCase().includes(term)
            || String(row.category?.name || '').toLowerCase().includes(term),
        );
    }, [products, search]);

    function openModal(row = null) {
        setEditing(row);
        setError('');
        setForm(row
            ? {
                sku: row.sku || '',
                name: row.name || '',
                category_id: row.category_id ?? '',
                price: row.price ?? '',
                branch_id: '',
                stock: '',
                min_stock: row.min_stock ?? 5,
                is_active: Boolean(row.is_active),
            }
            : INITIAL_FORM);
        setModalOpen(true);
    }

    function openStockModal(product) {
        setStockProduct(product);
        setError('');
        setStockForm({
            ...INITIAL_STOCK_FORM,
            branch_id: isBranchStaff ? String(user?.branch_id || '') : '',
        });
    }

    async function handleSave(event) {
        event.preventDefault();
        setError('');

        const payload = {
            sku: form.sku.trim(),
            name: form.name.trim(),
            category_id: form.category_id ? Number(form.category_id) : null,
            price: Number(form.price || 0),
            min_stock: form.min_stock !== '' ? Number(form.min_stock) : 5,
            is_active: Boolean(form.is_active),
        };

        if (!editing) {
            if (!isBranchStaff && form.branch_id) {
                payload.branch_id = Number(form.branch_id);
            }
            if (form.stock !== '') {
                payload.stock = Number(form.stock);
            }
        }

        await saveMutation.mutateAsync({ editingRow: editing, payload });
    }

    async function handleSaveStock(event) {
        event.preventDefault();
        if (!stockProduct) return;
        setError('');

        await stockMutation.mutateAsync({
            product_id: stockProduct.id,
            branch_id: Number(stockForm.branch_id),
            type: stockForm.type,
            quantity: Number(stockForm.quantity),
            notes: stockForm.notes || undefined,
        });
    }

    async function handleDelete(row) {
        const ok = await confirm({
            title: 'Hapus produk?',
            message: `Produk "${row.name}" akan dihapus. Lanjutkan?`,
            confirmText: 'Hapus',
            cancelText: 'Batal',
            variant: 'danger',
        });
        if (!ok) return;
        await deleteMutation.mutateAsync(row.id);
    }

    const columns = [
        { name: 'SKU', selector: (row) => row.sku, sortable: true },
        { name: 'Nama Produk', selector: (row) => row.name, sortable: true, wrap: true },
        { name: 'Kategori', selector: (row) => row.category?.name || '-', sortable: true, wrap: true },
        { name: 'Harga', selector: (row) => Number(row.price || 0), sortable: true, cell: (row) => formatRupiah(row.price) },
        { name: 'Stok', selector: (row) => Number(row.stock ?? 0), sortable: true },
        { name: 'Status', selector: (row) => (row.is_active ? 'Aktif' : 'Nonaktif'), sortable: true },
        {
            name: '',
            button: true,
            allowOverflow: true,
            ignoreRowClick: true,
            width: '80px',
            cell: (row) => (
                <RowMenu
                    row={row}
                    onEdit={openModal}
                    onDelete={handleDelete}
                />
            ),
        },
    ];

    const exportColumns = useMemo(() => [
        { header: 'SKU', value: (row) => row.sku || '-', width: 16 },
        { header: 'Nama Produk', value: (row) => row.name || '-', width: 24 },
        { header: 'Kategori', value: (row) => row.category?.name || '-', width: 18 },
        { header: 'Harga', value: (row) => Number(row.price || 0), width: 15 },
        { header: 'Stok', value: (row) => Number(row.stock ?? 0), width: 12 },
        { header: 'Status', value: (row) => (row.is_active ? 'Aktif' : 'Nonaktif'), width: 12 },
        { header: 'Tanggal Dibuat', value: (row) => (row.created_at ? new Date(row.created_at).toLocaleString('id-ID') : '-'), width: 22 },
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
                <div className="flex flex-wrap items-center gap-2.5">
                    <ExportExcelButton rows={filteredRows} columns={exportColumns} fileName="produk" dateField="created_at" />
                    <button
                        type="button"
                        onClick={() => openModal()}
                        className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition cursor-pointer hover:bg-indigo-700"
                    >
                        <PlusIcon className="h-4 w-4" />
                        Tambah Produk
                    </button>
                </div>
            </div>

            {(error || queryError) && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {error || queryError?.response?.data?.message || 'Gagal memuat data produk.'}
                </div>
            )}

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-3">
                    <div className="relative w-full max-w-sm">
                        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Cari nama produk atau SKU..."
                            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm"
                        />
                    </div>
                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch('')}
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
                    expandableRowsComponent={ProductBranchesExpandedRow}
                    pagination
                    paginationPerPage={10}
                    paginationRowsPerPageOptions={[10, 25, 50]}
                    paginationComponentOptions={{
                        rowsPerPageText: 'Baris per halaman',
                        rangeSeparatorText: 'dari',
                    }}
                    progressPending={loading}
                    progressComponent={<TableLoader />}
                    noDataComponent={<div className="px-5 py-12 text-sm text-slate-500">Belum ada data produk.</div>}
                    customStyles={DATA_TABLE_STYLES}
                    highlightOnHover
                    responsive
                    fixedHeader
                    fixedHeaderScrollHeight="520px"
                    persistTableHead
                />
            </div>

            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 overflow-y-auto">
                    <form onSubmit={handleSave} className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-semibold text-slate-900">
                            {editing ? 'Edit Produk' : 'Tambah Produk'}
                        </h3>

                        {error && (
                            <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                {error}
                            </div>
                        )}

                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    SKU<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="text"
                                    value={form.sku}
                                    onChange={(event) => setForm({ ...form, sku: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Nama Produk<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="text"
                                    value={form.name}
                                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">Kategori</span>
                                <select
                                    value={form.category_id}
                                    onChange={(event) => setForm({ ...form, category_id: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                >
                                    <option value="">Tanpa Kategori</option>
                                    {categories.map((category) => (
                                        <option key={category.id} value={category.id}>{category.name}</option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Harga<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="number"
                                    min="0"
                                    value={form.price}
                                    onChange={(event) => setForm({ ...form, price: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            {!editing && !isBranchStaff && (
                                <label>
                                    <span className="mb-1 block text-xs font-medium text-slate-600">Cabang Stok Awal</span>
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
                            )}

                            {!editing && (
                                <label>
                                    <span className="mb-1 block text-xs font-medium text-slate-600">Stok Awal</span>
                                    <input
                                        type="number"
                                        min="0"
                                        value={form.stock}
                                        onChange={(event) => setForm({ ...form, stock: event.target.value })}
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                    />
                                </label>
                            )}

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">Stok Minimum Default</span>
                                <input
                                    type="number"
                                    min="0"
                                    value={form.min_stock}
                                    onChange={(event) => setForm({ ...form, min_stock: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label className="flex items-center gap-2 self-end pb-2">
                                <input
                                    type="checkbox"
                                    checked={Boolean(form.is_active)}
                                    onChange={(event) => setForm({ ...form, is_active: event.target.checked })}
                                    className="h-4 w-4"
                                />
                                <span className="text-sm text-slate-700">Aktif</span>
                            </label>
                        </div>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition cursor-pointer hover:bg-slate-100"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={saveMutation.isPending}
                                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition cursor-pointer hover:bg-indigo-700 disabled:opacity-60"
                            >
                                {saveMutation.isPending && <Spinner size="sm" className="text-white" />}
                                {saveMutation.isPending ? 'Menyimpan...' : 'Simpan'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {stockProduct && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
                    <form onSubmit={handleSaveStock} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-semibold text-slate-900">Atur Stok</h3>
                        <p className="mt-1 text-sm text-slate-500">
                            {stockProduct.name} ({stockProduct.sku})
                        </p>

                        {error && (
                            <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                {error}
                            </div>
                        )}

                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Cabang<span className="ml-1 text-red-600">*</span>
                                </span>
                                <select
                                    required
                                    value={stockForm.branch_id}
                                    onChange={(event) => setStockForm({ ...stockForm, branch_id: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                >
                                    <option value="" hidden disabled>Pilih Cabang</option>
                                    {branches.map((branch) => (
                                        <option key={branch.id} value={branch.id}>{branch.name}</option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Jenis Perubahan<span className="ml-1 text-red-600">*</span>
                                </span>
                                <select
                                    required
                                    value={stockForm.type}
                                    onChange={(event) => setStockForm({ ...stockForm, type: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                >
                                    <option value="in">Tambah Stok (+)</option>
                                    <option value="out">Kurangi Stok (−)</option>
                                    <option value="adjustment">Set Stok Akhir</option>
                                </select>
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Jumlah<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="number"
                                    min="0"
                                    value={stockForm.quantity}
                                    onChange={(event) => setStockForm({ ...stockForm, quantity: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">Catatan</span>
                                <input
                                    type="text"
                                    value={stockForm.notes}
                                    onChange={(event) => setStockForm({ ...stockForm, notes: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>
                        </div>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setStockProduct(null)}
                                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition cursor-pointer hover:bg-slate-100"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={stockMutation.isPending}
                                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition cursor-pointer hover:bg-indigo-700 disabled:opacity-60"
                            >
                                {stockMutation.isPending && <Spinner size="sm" className="text-white" />}
                                {stockMutation.isPending ? 'Menyimpan...' : 'Simpan'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}