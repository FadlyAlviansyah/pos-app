import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import DataTable from 'react-data-table-component';
import {
    AlertTriangleIcon,
    PlusIcon,
    SearchIcon,
} from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

const TABLE_STYLES = {
    table: {
        style: {
            minWidth: '640px',
        },
    },
    headRow: {
        style: {
            backgroundColor: '#f8fafc',
            minHeight: '44px',
        },
    },
    headCells: {
        style: {
            color: '#64748b',
            fontSize: '12px',
            fontWeight: '600',
        },
    },
    rows: {
        style: {
            color: '#334155',
            fontSize: '14px',
            minHeight: '52px',
        },
    },
    pagination: {
        style: {
            borderTop: '1px solid #e2e8f0',
            color: '#64748b',
            fontSize: '12px',
        },
    },
};

const MOVEMENT_LABELS = {
    in: { text: 'Stok Masuk', className: 'bg-emerald-50 text-emerald-700' },
    out: { text: 'Stok Keluar', className: 'bg-rose-50 text-rose-700' },
    adjustment: { text: 'Penyesuaian', className: 'bg-sky-50 text-sky-700' },
    sale: { text: 'Penjualan', className: 'bg-amber-50 text-amber-700' },
    sale_cancel: { text: 'Batal Transaksi', className: 'bg-indigo-50 text-indigo-700' },
    manual: { text: 'Manual', className: 'bg-slate-100 text-slate-700' },
};

function getStockBadge(stock, minStock) {
    if (stock <= 0) {
        return { text: `Habis (${stock})`, className: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200' };
    }
    if (stock <= minStock) {
        return { text: `Menipis (${stock})`, className: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200' };
    }
    return { text: `${stock} unit`, className: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' };
}

function getMovementLabel(row) {
    if (MOVEMENT_LABELS[row.type]) {
        return MOVEMENT_LABELS[row.type];
    }
    return Number(row.quantity) >= 0 ? MOVEMENT_LABELS.in : MOVEMENT_LABELS.out;
}

function RowMenu({ row, onAdd, onSubtract, onSet }) {
    const [open, setOpen] = useState(false);
    const [coords, setCoords] = useState({ top: 0, left: 0 });
    const buttonRef = useRef(null);
    const menuRef = useRef(null);

    function toggleMenu(event) {
        event.stopPropagation();
        if (open) {
            setOpen(false);
            return;
        }
        const rect = buttonRef.current?.getBoundingClientRect();
        if (rect) {
            const menuWidth = 160;
            const spaceBelow = window.innerHeight - rect.bottom;
            const estimatedHeight = 120;
            const top = spaceBelow < estimatedHeight
                ? rect.top - estimatedHeight - 4
                : rect.bottom + 4;
            const left = Math.max(8, rect.right - menuWidth);
            setCoords({ top, left });
        }
        setOpen(true);
    }

    useEffect(() => {
        if (!open) return undefined;

        function handleClickOutside(event) {
            if (
                menuRef.current?.contains(event.target)
                || buttonRef.current?.contains(event.target)
            ) {
                return;
            }
            setOpen(false);
        }

        function handleClose() {
            setOpen(false);
        }

        function handleKeyDown(event) {
            if (event.key === 'Escape') setOpen(false);
        }

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        window.addEventListener('scroll', handleClose, true);
        window.addEventListener('resize', handleClose);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('scroll', handleClose, true);
            window.removeEventListener('resize', handleClose);
        };
    }, [open]);

    return (
        <div className="relative flex justify-end">
            <button
                ref={buttonRef}
                type="button"
                onClick={toggleMenu}
                aria-label="Menu aksi"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
            >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <circle cx="12" cy="5" r="2" />
                    <circle cx="12" cy="12" r="2" />
                    <circle cx="12" cy="19" r="2" />
                </svg>
            </button>

            {open && createPortal(
                <div
                    ref={menuRef}
                    style={{ position: 'fixed', top: coords.top, left: coords.left, width: '160px', zIndex: 60 }}
                    className="overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
                >
                    <button
                        type="button"
                        onClick={() => {
                            setOpen(false);
                            onAdd(row);
                        }}
                        className="flex w-full cursor-pointer items-center px-3 py-2 text-left text-xs font-medium text-emerald-700 transition hover:bg-emerald-50"
                    >
                        + Tambah Stok
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setOpen(false);
                            onSubtract(row);
                        }}
                        className="flex w-full cursor-pointer items-center px-3 py-2 text-left text-xs font-medium text-rose-700 transition hover:bg-rose-50"
                    >
                        − Kurangi Stok
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setOpen(false);
                            onSet(row);
                        }}
                        className="flex w-full cursor-pointer items-center px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                    >
                        Set Stok Akhir
                    </button>
                </div>,
                document.body,
            )}
        </div>
    );
}

export default function InventoryPage({ title, subtitle, icon: Icon }) {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const canManageStock = ['admin', 'owner', 'manager'].includes(user?.role);
    const canSwitchBranch = ['admin', 'owner'].includes(user?.role);

    const [activeTab, setActiveTab] = useState('balances');
    const [selectedBranchId, setSelectedBranchId] = useState(
        canSwitchBranch ? '' : String(user?.branch_id || ''),
    );
    const [search, setSearch] = useState('');
    const [lowStockOnly, setLowStockOnly] = useState(false);
    const [error, setError] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [modalError, setModalError] = useState('');
    const [form, setForm] = useState({
        branch_id: '',
        product_id: '',
        type: 'in',
        quantity: '',
        min_stock: '',
        notes: '',
    });

    useEffect(() => {
        if (!modalOpen) return undefined;
        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = originalOverflow;
        };
    }, [modalOpen]);

    const { data: branches = [] } = useQuery({
        queryKey: ['api-options', '/branches'],
        queryFn: async () => {
            const response = await api.get('/branches');
            return response.data.data || [];
        },
        enabled: canSwitchBranch || modalOpen,
        staleTime: 5 * 60_000,
    });

    const { data: products = [] } = useQuery({
        queryKey: ['api-options', '/products'],
        queryFn: async () => {
            const response = await api.get('/products');
            return response.data.data || [];
        },
        enabled: modalOpen,
        staleTime: 5 * 60_000,
    });

    const branchQueryParam = selectedBranchId ? `?branch_id=${selectedBranchId}` : '';

    const {
        data: balances = [],
        isPending: balancesLoading,
        error: balancesError,
    } = useQuery({
        queryKey: ['inventory-balances', selectedBranchId],
        queryFn: async () => {
            const response = await api.get(`/stocks/balances${branchQueryParam}`);
            return response.data.data || [];
        },
        staleTime: 30_000,
    });

    const {
        data: movements = [],
        isPending: movementsLoading,
        error: movementsError,
    } = useQuery({
        queryKey: ['inventory-movements', selectedBranchId],
        queryFn: async () => {
            const response = await api.get(`/stocks${branchQueryParam}`);
            return response.data.data || [];
        },
        enabled: activeTab === 'movements',
        staleTime: 30_000,
    });

    const filteredBalances = useMemo(() => {
        const term = search.trim().toLowerCase();
        return balances.filter((row) => {
            if (lowStockOnly && !row.is_low_stock) return false;
            if (!term) return true;
            return (
                row.product?.name?.toLowerCase().includes(term)
                || row.product?.sku?.toLowerCase().includes(term)
                || row.product?.category?.name?.toLowerCase().includes(term)
                || row.branch?.name?.toLowerCase().includes(term)
                || row.branch?.code?.toLowerCase().includes(term)
            );
        });
    }, [balances, search, lowStockOnly]);

    const filteredMovements = useMemo(() => {
        const term = search.trim().toLowerCase();
        return movements.filter((row) => {
            if (!term) return true;
            return (
                row.product?.name?.toLowerCase().includes(term)
                || row.product?.sku?.toLowerCase().includes(term)
                || row.branch?.name?.toLowerCase().includes(term)
                || row.notes?.toLowerCase().includes(term)
            );
        });
    }, [movements, search]);

    const summary = useMemo(() => {
        const totalRows = balances.length;
        const lowCount = balances.filter((row) => row.stock > 0 && row.stock <= row.min_stock).length;
        const outCount = balances.filter((row) => row.stock <= 0).length;
        const totalUnits = balances.reduce((sum, row) => sum + Number(row.stock || 0), 0);
        return { totalRows, lowCount, outCount, totalUnits };
    }, [balances]);

    const selectedBalance = useMemo(() => {
        if (!form.branch_id || !form.product_id) return null;
        return balances.find(
            (row) => String(row.branch_id) === String(form.branch_id)
                && String(row.product_id) === String(form.product_id),
        ) || null;
    }, [balances, form.branch_id, form.product_id]);

    const previewStock = useMemo(() => {
        if (form.quantity === '' || form.quantity === null) return null;
        const qty = Number(form.quantity);
        if (Number.isNaN(qty)) return null;
        const current = selectedBalance ? Number(selectedBalance.stock) : 0;

        if (form.type === 'in') return current + Math.abs(qty);
        if (form.type === 'out') return current - Math.abs(qty);
        return qty;
    }, [form.quantity, form.type, selectedBalance]);

    const adjustMutation = useMutation({
        mutationFn: (payload) => api.post('/stocks', payload),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['inventory-balances'] }),
                queryClient.invalidateQueries({ queryKey: ['inventory-movements'] }),
                queryClient.invalidateQueries({ queryKey: ['module', '/products'] }),
                queryClient.invalidateQueries({ queryKey: ['module', '/stocks'] }),
                queryClient.invalidateQueries({ queryKey: ['inventory-products'] }),
            ]);
            setModalOpen(false);
            setError('');
        },
    });

    function openAdjustModal(preset = {}) {
        const defaultBranchId = preset.branch_id
            ?? (canSwitchBranch ? (selectedBranchId || branches[0]?.id || '') : (user?.branch_id || ''));

        setForm({
            branch_id: String(defaultBranchId || ''),
            product_id: String(preset.product_id || ''),
            type: preset.type || 'in',
            quantity: preset.type === 'adjustment' && preset.stock !== undefined
                ? String(preset.stock)
                : '',
            min_stock: preset.min_stock !== undefined ? String(preset.min_stock) : '',
            notes: '',
        });
        setModalError('');
        setModalOpen(true);
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setModalError('');

        const qty = Number(form.quantity);
        if (Number.isNaN(qty) || (form.type !== 'adjustment' && qty < 1) || (form.type === 'adjustment' && qty < 0)) {
            setModalError(
                form.type === 'adjustment'
                    ? 'Stok akhir tidak boleh negatif.'
                    : 'Jumlah tambah/kurangi minimal 1.',
            );
            return;
        }

        const payload = {
            branch_id: Number(form.branch_id),
            product_id: Number(form.product_id),
            type: form.type,
            quantity: qty,
            notes: form.notes.trim() || undefined,
        };

        if (form.min_stock !== '') {
            payload.min_stock = Number(form.min_stock);
        }

        try {
            await adjustMutation.mutateAsync(payload);
        } catch (requestError) {
            const validation = requestError.response?.data?.errors;
            setModalError(
                validation
                    ? Object.values(validation).flat().join(' ')
                    : requestError.response?.data?.message || 'Gagal memperbarui stok.',
            );
        }
    }

    const balanceColumns = [
        {
            name: 'SKU',
            selector: (row) => row.product?.sku || '-',
            sortable: true,
            width: '120px',
        },
        {
            name: 'Produk',
            selector: (row) => row.product?.name || '-',
            sortable: true,
            wrap: true,
            cell: (row) => (
                <div>
                    <p className="font-medium text-slate-900">{row.product?.name || '-'}</p>
                    <p className="text-xs text-slate-500">{row.product?.category?.name || 'Tanpa kategori'}</p>
                </div>
            ),
        },
        {
            name: 'Cabang',
            selector: (row) => row.branch?.name || '-',
            sortable: true,
            wrap: true,
            cell: (row) => (
                <div>
                    <p className="font-medium text-slate-700">{row.branch?.name || '-'}</p>
                    <p className="text-xs text-slate-500">{row.branch?.code || '-'}</p>
                </div>
            ),
        },
        {
            name: 'Stok Cabang',
            selector: (row) => Number(row.stock),
            sortable: true,
            width: '150px',
            cell: (row) => {
                const badge = getStockBadge(row.stock, row.min_stock);
                return (
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>
                        {badge.text}
                    </span>
                );
            },
        },
        {
            name: 'Min. Stok',
            selector: (row) => Number(row.min_stock),
            sortable: true,
            width: '110px',
        },
        ...(canManageStock ? [{
            name: '',
            button: true,
            allowOverflow: true,
            ignoreRowClick: true,
            width: '80px',
            cell: (row) => (
                <RowMenu
                    row={row}
                    onAdd={(item) => openAdjustModal({
                        branch_id: item.branch_id,
                        product_id: item.product_id,
                        type: 'in',
                        min_stock: item.min_stock,
                    })}
                    onSubtract={(item) => openAdjustModal({
                        branch_id: item.branch_id,
                        product_id: item.product_id,
                        type: 'out',
                        min_stock: item.min_stock,
                    })}
                    onSet={(item) => openAdjustModal({
                        branch_id: item.branch_id,
                        product_id: item.product_id,
                        type: 'adjustment',
                        stock: item.stock,
                        min_stock: item.min_stock,
                    })}
                />
            ),
        }] : []),
    ];

    const movementColumns = [
        {
            name: 'Tanggal',
            selector: (row) => row.created_at || '',
            sortable: true,
            width: '170px',
            cell: (row) => (row.created_at ? new Date(row.created_at).toLocaleString('id-ID') : '-'),
        },
        {
            name: 'Produk',
            selector: (row) => row.product?.name || '-',
            sortable: true,
            wrap: true,
            cell: (row) => (
                <div>
                    <p className="font-medium text-slate-900">{row.product?.name || '-'}</p>
                    <p className="text-xs text-slate-500">{row.product?.sku || '-'}</p>
                </div>
            ),
        },
        {
            name: 'Cabang',
            selector: (row) => row.branch?.name || '-',
            sortable: true,
            wrap: true,
        },
        {
            name: 'Jenis',
            selector: (row) => row.type || 'manual',
            sortable: true,
            width: '140px',
            cell: (row) => {
                const label = getMovementLabel(row);
                return (
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${label.className}`}>
                        {label.text}
                    </span>
                );
            },
        },
        {
            name: 'Perubahan',
            selector: (row) => Number(row.quantity),
            sortable: true,
            width: '115px',
            cell: (row) => {
                const qty = Number(row.quantity || 0);
                return (
                    <span className={`font-semibold ${qty >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {qty > 0 ? `+${qty}` : qty}
                    </span>
                );
            },
        },
        {
            name: 'Sebelum → Sesudah',
            selector: (row) => row.stock_after,
            width: '150px',
            cell: (row) => `${row.stock_before} → ${row.stock_after}`,
        },
        {
            name: 'Oleh',
            selector: (row) => row.user?.name || '-',
            width: '140px',
        },
        {
            name: 'Catatan',
            selector: (row) => row.notes || '-',
            wrap: true,
        },
    ];

    const displayError = error || balancesError?.response?.data?.message || movementsError?.response?.data?.message;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <Icon className="h-5 w-5" />
                    </div>
                    <div>
                        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
                        <p className="text-sm text-slate-500">
                            {subtitle}
                            {!canSwitchBranch && user?.branch?.name ? ` · ${user.branch.name}` : ''}
                        </p>
                    </div>
                </div>
                {canManageStock && (
                    <button
                        type="button"
                        onClick={() => openAdjustModal({ type: 'in' })}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
                    >
                        <PlusIcon className="h-4 w-4" />
                        Atur Stok Cabang
                    </button>
                )}
            </div>

            {displayError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {displayError}
                </div>
            )}

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                    <p className="text-xs font-medium text-slate-500">Item Stok Terdata</p>
                    <p className="mt-1 text-2xl font-semibold text-slate-900">{summary.totalRows}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                    <p className="text-xs font-medium text-slate-500">Total Unit Tersedia</p>
                    <p className="mt-1 text-2xl font-semibold text-indigo-600">{summary.totalUnits.toLocaleString('id-ID')}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <AlertTriangleIcon className="h-3.5 w-3.5 text-amber-500" />
                        Stok Menipis
                    </p>
                    <p className="mt-1 text-2xl font-semibold text-amber-600">{summary.lowCount}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                    <p className="text-xs font-medium text-slate-500">Stok Habis</p>
                    <p className="mt-1 text-2xl font-semibold text-rose-600">{summary.outCount}</p>
                </div>
            </section>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 pt-3">
                    <div className="flex gap-1">
                        <button
                            type="button"
                            onClick={() => setActiveTab('balances')}
                            className={`cursor-pointer border-b-2 px-3 pb-3 text-sm font-medium transition ${
                                activeTab === 'balances'
                                    ? 'border-indigo-600 text-indigo-600'
                                    : 'border-transparent text-slate-500 hover:text-slate-700'
                            }`}
                        >
                            Stok Per Cabang
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('movements')}
                            className={`cursor-pointer border-b-2 px-3 pb-3 text-sm font-medium transition ${
                                activeTab === 'movements'
                                    ? 'border-indigo-600 text-indigo-600'
                                    : 'border-transparent text-slate-500 hover:text-slate-700'
                            }`}
                        >
                            Riwayat Pergerakan
                        </button>
                    </div>
                </div>

                <DataTable
                    columns={activeTab === 'balances' ? balanceColumns : movementColumns}
                    data={activeTab === 'balances' ? filteredBalances : filteredMovements}
                    keyField="id"
                    pagination
                    paginationPerPage={10}
                    paginationRowsPerPageOptions={[10, 25, 50]}
                    paginationComponentOptions={{
                        rowsPerPageText: 'Baris per halaman',
                        rangeSeparatorText: 'dari',
                    }}
                    progressPending={activeTab === 'balances' ? balancesLoading : movementsLoading}
                    progressComponent={<div className="px-5 py-10 text-sm text-slate-500">Memuat data stok...</div>}
                    noDataComponent={
                        <div className="px-5 py-12 text-sm text-slate-500">
                            {activeTab === 'balances' ? 'Belum ada data stok cabang.' : 'Belum ada riwayat pergerakan stok.'}
                        </div>
                    }
                    subHeader={
                        <div className="flex w-full flex-wrap items-center gap-3 py-3">
                            <div className="relative w-full max-w-xs">
                                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                    placeholder="Cari produk, SKU, atau cabang..."
                                    className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                                />
                            </div>
                            {canSwitchBranch ? (
                                <select
                                    value={selectedBranchId}
                                    onChange={(event) => setSelectedBranchId(event.target.value)}
                                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                                >
                                    <option value="">Semua Cabang</option>
                                    {branches.map((branch) => (
                                        <option key={branch.id} value={branch.id}>
                                            {branch.name} ({branch.code})
                                        </option>
                                    ))}
                                </select>
                            ) : user?.branch?.name ? (
                                <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700">
                                    Cabang: {user.branch.name}
                                </span>
                            ) : null}
                            {activeTab === 'balances' && (
                                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700">
                                    <input
                                        type="checkbox"
                                        checked={lowStockOnly}
                                        onChange={(event) => setLowStockOnly(event.target.checked)}
                                        className="h-3.5 w-3.5 rounded text-indigo-600"
                                    />
                                    Stok Menipis Saja
                                </label>
                            )}
                            {(search || lowStockOnly || (canSwitchBranch && selectedBranchId)) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch('');
                                        setLowStockOnly(false);
                                        if (canSwitchBranch) setSelectedBranchId('');
                                    }}
                                    className="cursor-pointer text-xs font-medium text-indigo-600 hover:text-indigo-800"
                                >
                                    Reset filter
                                </button>
                            )}
                        </div>
                    }
                    subHeaderAlign="left"
                    customStyles={TABLE_STYLES}
                    highlightOnHover
                    responsive
                    fixedHeader
                    fixedHeaderScrollHeight="520px"
                    persistTableHead
                />
            </div>

            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
                    <form onSubmit={handleSubmit} className="my-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-semibold text-slate-900">Atur Stok Cabang</h3>
                        <p className="mt-1 text-xs text-slate-500">
                            Tambah, kurangi, atau tetapkan stok akhir produk untuk cabang yang dipilih.
                        </p>

                        {modalError && (
                            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                {modalError}
                            </div>
                        )}

                        <div className="mt-5 space-y-4">
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    ['in', '+ Tambah Stok', 'border-emerald-600 bg-emerald-50 text-emerald-700'],
                                    ['out', '− Kurangi Stok', 'border-rose-600 bg-rose-50 text-rose-700'],
                                    ['adjustment', 'Set Stok Akhir', 'border-indigo-600 bg-indigo-50 text-indigo-700'],
                                ].map(([mode, label, activeClass]) => (
                                    <button
                                        key={mode}
                                        type="button"
                                        onClick={() => setForm((current) => ({ ...current, type: mode }))}
                                        className={`cursor-pointer rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                                            form.type === mode
                                                ? activeClass
                                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                        }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <label>
                                    <span className="mb-1 block text-xs font-medium text-slate-600">
                                        Cabang <span className="text-red-600">*</span>
                                    </span>
                                    <select
                                        required
                                        disabled={!canSwitchBranch}
                                        value={form.branch_id}
                                        onChange={(event) => setForm((current) => ({ ...current, branch_id: event.target.value }))}
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-500"
                                    >
                                        <option value="" hidden disabled>Pilih Cabang</option>
                                        {branches.map((branch) => (
                                            <option key={branch.id} value={branch.id}>
                                                {branch.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label>
                                    <span className="mb-1 block text-xs font-medium text-slate-600">
                                        Produk <span className="text-red-600">*</span>
                                    </span>
                                    <select
                                        required
                                        value={form.product_id}
                                        onChange={(event) => setForm((current) => ({ ...current, product_id: event.target.value }))}
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                    >
                                        <option value="" hidden disabled>Pilih Produk</option>
                                        {products.map((product) => (
                                            <option key={product.id} value={product.id}>
                                                {product.name} ({product.sku})
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>

                            {form.branch_id && form.product_id && (
                                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                                    <span className="text-slate-600">
                                        Stok saat ini:{' '}
                                        <strong className="text-slate-900">
                                            {selectedBalance ? selectedBalance.stock : 0} unit
                                        </strong>
                                    </span>
                                    {previewStock !== null && (
                                        <span className="text-slate-600">
                                            Stok sesudah:{' '}
                                            <strong className={previewStock < 0 ? 'text-rose-600' : 'text-indigo-700'}>
                                                {previewStock} unit
                                            </strong>
                                        </span>
                                    )}
                                </div>
                            )}

                            <div className="grid gap-4 sm:grid-cols-2">
                                <label>
                                    <span className="mb-1 block text-xs font-medium text-slate-600">
                                        {form.type === 'adjustment' ? 'Stok Akhir' : 'Jumlah'}{' '}
                                        <span className="text-red-600">*</span>
                                    </span>
                                    <input
                                        required
                                        type="number"
                                        min={form.type === 'adjustment' ? 0 : 1}
                                        value={form.quantity}
                                        onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))}
                                        placeholder={form.type === 'adjustment' ? 'Mis. 25' : 'Mis. 10'}
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                    />
                                </label>

                                <label>
                                    <span className="mb-1 block text-xs font-medium text-slate-600">
                                        Stok Minimum (opsional)
                                    </span>
                                    <input
                                        type="number"
                                        min={0}
                                        value={form.min_stock}
                                        onChange={(event) => setForm((current) => ({ ...current, min_stock: event.target.value }))}
                                        placeholder="Mis. 5"
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                    />
                                </label>
                            </div>

                            <label className="block">
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Catatan (opsional)
                                </span>
                                <input
                                    type="text"
                                    value={form.notes}
                                    onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                                    placeholder="Mis. Restock supplier, barang rusak, stock opname..."
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>
                        </div>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-100"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={adjustMutation.isPending}
                                className="cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
                            >
                                {adjustMutation.isPending ? 'Menyimpan...' : 'Simpan'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}