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

async function fetchApiData(endpoint) {
    const response = await api.get(endpoint);
    return response.data.data || [];
}

const INITIAL_FORM = {
    business_id: '',
    name: '',
    phone: '',
    email: '',
    address: '',
    points: 0,
};

function RowMenu({ row, onEdit, onDelete }) {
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
            const menuWidth = 144;
            const spaceBelow = window.innerHeight - rect.bottom;
            const estimatedHeight = 88;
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
                    style={{ position: 'fixed', top: coords.top, left: coords.left, width: '144px', zIndex: 60 }}
                    className="overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
                >
                    <button
                        type="button"
                        onClick={() => {
                            setOpen(false);
                            onEdit(row);
                        }}
                        className="flex w-full cursor-pointer items-center px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700"
                    >
                        Edit
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setOpen(false);
                            onDelete(row);
                        }}
                        className="flex w-full cursor-pointer items-center px-3 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50 hover:text-rose-700"
                    >
                        Hapus
                    </button>
                </div>,
                document.body,
            )}
        </div>
    );
}

export default function CustomersPage({
    title = 'Pelanggan',
    subtitle = 'Data pelanggan setia dan riwayat pembelian.',
    icon: Icon,
}) {
    const { user } = useAuth();
    const confirm = useConfirm();
    const queryClient = useQueryClient();
    const isAdmin = user?.role === 'admin';

    const [search, setSearch] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(INITIAL_FORM);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!modalOpen) return undefined;
        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = originalOverflow;
        };
    }, [modalOpen]);

    const {
        data: customers = [],
        isPending: loading,
        error: queryError,
    } = useQuery({
        queryKey: ['module', '/customers', user?.business_id],
        queryFn: () => fetchApiData('/customers'),
    });

    const { data: businesses = [] } = useQuery({
        queryKey: ['api-options', '/branches/businesses', user?.business_id],
        queryFn: () => fetchApiData('/branches/businesses'),
        enabled: modalOpen && isAdmin,
        staleTime: 5 * 60_000,
    });

    const saveMutation = useMutation({
        mutationFn: async ({ editingRow, payload }) => {
            if (editingRow) {
                await api.put(`/customers/${editingRow.id}`, payload);
            } else {
                await api.post('/customers', payload);
            }
        },
        onSuccess: async (_data, variables) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', '/customers'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['api-options', '/customers'], refetchType: 'all' }),
            ]);
            toast.success(variables.editingRow ? 'Pelanggan berhasil diperbarui.' : 'Pelanggan berhasil ditambahkan.');
            closeModal();
        },
        onError: (requestError) => {
            const validation = requestError.response?.data?.errors;
            const message = validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal menyimpan pelanggan.';
            setError(message);
            toast.error(message);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => api.delete(`/customers/${id}`),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', '/customers'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['api-options', '/customers'], refetchType: 'all' }),
            ]);
            toast.success('Pelanggan berhasil dihapus.');
        },
        onError: (requestError) => {
            const message = requestError.response?.data?.message || 'Gagal menghapus pelanggan.';
            setError(message);
            toast.error(message);
        },
    });

    const filteredRows = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return customers;
        return customers.filter((row) =>
            String(row.name || '').toLowerCase().includes(term)
            || String(row.email || '').toLowerCase().includes(term)
            || String(row.phone || '').toLowerCase().includes(term),
        );
    }, [customers, search]);

    function openModal(row = null) {
        setEditing(row);
        setError('');
        setForm(row
            ? {
                business_id: row.business_id ?? '',
                name: row.name || '',
                phone: row.phone || '',
                email: row.email || '',
                address: row.address || '',
                points: row.points ?? 0,
            }
            : INITIAL_FORM);
        setModalOpen(true);
    }

    function closeModal() {
        setModalOpen(false);
        setEditing(null);
        setError('');
        setForm(INITIAL_FORM);
    }

    async function handleSave(event) {
        event.preventDefault();
        setError('');

        const payload = {
            name: form.name.trim(),
            phone: form.phone.trim(),
            email: form.email || null,
            address: form.address || null,
            points: Number(form.points || 0),
        };

        if (isAdmin && form.business_id) {
            payload.business_id = Number(form.business_id);
        }

        await saveMutation.mutateAsync({ editingRow: editing, payload });
    }

    async function handleDelete(row) {
        const ok = await confirm({
            title: 'Hapus pelanggan?',
            message: `Pelanggan "${row.name}" akan dihapus. Lanjutkan?`,
            confirmText: 'Hapus',
            cancelText: 'Batal',
            variant: 'danger',
        });
        if (!ok) return;
        await deleteMutation.mutateAsync(row.id);
    }

    const columns = [
        { name: 'Nama', selector: (row) => row.name, sortable: true, wrap: true },
        { name: 'Telepon', selector: (row) => row.phone || '-', sortable: true },
        { name: 'Email', selector: (row) => row.email || '-', sortable: true, wrap: true },
        { name: 'Poin', selector: (row) => Number(row.points ?? 0), sortable: true },
        { name: 'Jumlah Transaksi', selector: (row) => Number(row.transactions_count ?? 0), sortable: true },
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
        { header: 'Nama', value: (row) => row.name || '-', width: 22 },
        { header: 'Telepon', value: (row) => row.phone || '-', width: 18 },
        { header: 'Email', value: (row) => row.email || '-', width: 24 },
        { header: 'Alamat', value: (row) => row.address || '-', width: 28 },
        { header: 'Poin', value: (row) => Number(row.points ?? 0), width: 12 },
        { header: 'Jumlah Transaksi', value: (row) => Number(row.transactions_count ?? 0), width: 18 },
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
                    <ExportExcelButton rows={filteredRows} columns={exportColumns} fileName="pelanggan" dateField="created_at" />
                    <button
                        type="button"
                        onClick={() => openModal()}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
                    >
                        <PlusIcon className="h-4 w-4" />
                        Tambah Pelanggan
                    </button>
                </div>
            </div>

            {((error && !modalOpen) || queryError) && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {(!modalOpen && error) || queryError?.response?.data?.message || 'Gagal memuat data pelanggan.'}
                </div>
            )}

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-3">
                    <div className="relative w-full max-w-sm">
                        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Cari nama, email, atau nomor telepon..."
                            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm"
                        />
                    </div>
                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch('')}
                            className="cursor-pointer text-xs font-medium text-indigo-600 hover:text-indigo-800"
                        >
                            Reset filter
                        </button>
                    )}
                </div>

                <DataTable
                    columns={columns}
                    data={filteredRows}
                    keyField="id"
                    pagination
                    paginationPerPage={10}
                    paginationRowsPerPageOptions={[10, 25, 50]}
                    paginationComponentOptions={{
                        rowsPerPageText: 'Baris per halaman',
                        rangeSeparatorText: 'dari',
                    }}
                    progressPending={loading}
                    progressComponent={<TableLoader />}
                    noDataComponent={<div className="px-5 py-12 text-sm text-slate-500">Belum ada data pelanggan.</div>}
                    customStyles={DATA_TABLE_STYLES}
                    highlightOnHover
                    responsive
                    fixedHeader
                    fixedHeaderScrollHeight="520px"
                    persistTableHead
                />
            </div>

            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
                    <form onSubmit={handleSave} className="my-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-semibold text-slate-900">
                            {editing ? 'Edit Pelanggan' : 'Tambah Pelanggan'}
                        </h3>

                        {error && (
                            <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                {error}
                            </div>
                        )}

                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            {isAdmin && (
                                <label className="sm:col-span-2">
                                    <span className="mb-1 block text-xs font-medium text-slate-600">
                                        Bisnis<span className="ml-1 text-red-600">*</span>
                                    </span>
                                    <select
                                        required
                                        value={form.business_id}
                                        onChange={(event) => setForm({ ...form, business_id: event.target.value })}
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                    >
                                        <option value="" hidden disabled>Pilih Bisnis</option>
                                        {businesses.map((business) => (
                                            <option key={business.id} value={business.id}>{business.name}</option>
                                        ))}
                                    </select>
                                </label>
                            )}

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Nama<span className="ml-1 text-red-600">*</span>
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
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    No. Telepon<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="text"
                                    value={form.phone}
                                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">Email</span>
                                <input
                                    type="email"
                                    value={form.email}
                                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">Poin</span>
                                <input
                                    type="number"
                                    min="0"
                                    value={form.points}
                                    onChange={(event) => setForm({ ...form, points: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label className="sm:col-span-2">
                                <span className="mb-1 block text-xs font-medium text-slate-600">Alamat</span>
                                <textarea
                                    rows={3}
                                    value={form.address}
                                    onChange={(event) => setForm({ ...form, address: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>
                        </div>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={closeModal}
                                className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-100"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={saveMutation.isPending}
                                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
                            >
                                {saveMutation.isPending && <Spinner size="sm" className="text-white" />}
                                {saveMutation.isPending ? 'Menyimpan...' : 'Simpan'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}