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

const INITIAL_FORM = {
    code: '',
    name: '',
    category_id: '',
    description: '',
    price: '',
    duration_minutes: '',
    is_active: true,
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition cursor-pointer hover:bg-slate-100 hover:text-slate-700"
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
                        className="flex w-full items-center px-3 py-2 text-left text-xs font-medium text-slate-700 transition cursor-pointer hover:bg-indigo-50 hover:text-indigo-700"
                    >
                        Edit
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setOpen(false);
                            onDelete(row);
                        }}
                        className="flex w-full items-center px-3 py-2 text-left text-xs font-medium text-rose-600 transition cursor-pointer hover:bg-rose-50 hover:text-rose-700"
                    >
                        Hapus
                    </button>
                </div>,
                document.body,
            )}
        </div>
    );
}

export default function ServicesPage({
    title = 'Layanan',
    subtitle = 'Kelola daftar layanan yang ditawarkan.',
    icon: Icon,
}) {
    const { user } = useAuth();
    const confirm = useConfirm();
    const queryClient = useQueryClient();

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
        data: services = [],
        isPending: loading,
        error: queryError,
    } = useQuery({
        queryKey: ['module', '/services', user?.business_id],
        queryFn: () => fetchApiData('/services'),
    });

    const { data: categories = [] } = useQuery({
        queryKey: ['api-options', '/categories', user?.business_id],
        queryFn: () => fetchApiData('/categories'),
        enabled: modalOpen,
        staleTime: 5 * 60_000,
    });

    const saveMutation = useMutation({
        mutationFn: async ({ editingRow, payload }) => {
            if (editingRow) {
                await api.put(`/services/${editingRow.id}`, payload);
            } else {
                await api.post('/services', payload);
            }
        },
        onSuccess: async (_data, variables) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', '/services'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['api-options', '/services'], refetchType: 'all' }),
            ]);
            toast.success(variables.editingRow ? 'Layanan berhasil diperbarui.' : 'Layanan berhasil ditambahkan.');
            closeModal();
        },
        onError: (requestError) => {
            const validation = requestError.response?.data?.errors;
            const message = validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal menyimpan layanan.';
            setError(message);
            toast.error(message);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => api.delete(`/services/${id}`),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', '/services'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['api-options', '/services'], refetchType: 'all' }),
            ]);
            toast.success('Layanan berhasil dihapus.');
        },
        onError: (requestError) => {
            const message = requestError.response?.data?.message || 'Gagal menghapus layanan.';
            setError(message);
            toast.error(message);
        },
    });

    const filteredRows = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return services;
        return services.filter((row) =>
            String(row.name || '').toLowerCase().includes(term)
            || String(row.code || '').toLowerCase().includes(term)
            || String(row.category?.name || '').toLowerCase().includes(term),
        );
    }, [services, search]);

    function openModal(row = null) {
        setEditing(row);
        setError('');
        setForm(row
            ? {
                code: row.code || '',
                name: row.name || '',
                category_id: row.category_id ?? '',
                description: row.description || '',
                price: row.price ?? '',
                duration_minutes: row.duration_minutes ?? '',
                is_active: Boolean(row.is_active),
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
            code: form.code.trim(),
            name: form.name.trim(),
            category_id: form.category_id ? Number(form.category_id) : null,
            description: form.description || null,
            price: Number(form.price || 0),
            duration_minutes: Number(form.duration_minutes || 0),
            is_active: Boolean(form.is_active),
        };

        await saveMutation.mutateAsync({ editingRow: editing, payload });
    }

    async function handleDelete(row) {
        const ok = await confirm({
            title: 'Hapus layanan?',
            message: `Layanan "${row.name}" akan dihapus. Lanjutkan?`,
            confirmText: 'Hapus',
            cancelText: 'Batal',
            variant: 'danger',
        });
        if (!ok) return;
        await deleteMutation.mutateAsync(row.id);
    }

    const columns = [
        { name: 'Kode', selector: (row) => row.code, sortable: true },
        { name: 'Nama Layanan', selector: (row) => row.name, sortable: true, wrap: true },
        { name: 'Kategori', selector: (row) => row.category?.name || '-', sortable: true, wrap: true },
        { name: 'Harga', selector: (row) => Number(row.price || 0), sortable: true, cell: (row) => formatRupiah(row.price) },
        { name: 'Durasi (menit)', selector: (row) => Number(row.duration_minutes || 0), sortable: true },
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
        { header: 'Kode', value: (row) => row.code || '-', width: 16 },
        { header: 'Nama Layanan', value: (row) => row.name || '-', width: 24 },
        { header: 'Kategori', value: (row) => row.category?.name || '-', width: 18 },
        { header: 'Harga', value: (row) => Number(row.price || 0), width: 15 },
        { header: 'Durasi (menit)', value: (row) => Number(row.duration_minutes || 0), width: 16 },
        { header: 'Status', value: (row) => (row.is_active ? 'Aktif' : 'Nonaktif'), width: 12 },
        { header: 'Deskripsi', value: (row) => row.description || '-', width: 28 },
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
                    <ExportExcelButton rows={filteredRows} columns={exportColumns} fileName="layanan" dateField="created_at" />
                    <button
                        type="button"
                        onClick={() => openModal()}
                        className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition cursor-pointer hover:bg-indigo-700"
                    >
                        <PlusIcon className="h-4 w-4" />
                        Tambah Layanan
                    </button>
                </div>
            </div>

            {((error && !modalOpen) || queryError) && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {(!modalOpen && error) || queryError?.response?.data?.message || 'Gagal memuat data layanan.'}
                </div>
            )}

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-3">
                    <div className="relative w-full max-w-sm">
                        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Cari nama layanan..."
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
                    pagination
                    paginationPerPage={10}
                    paginationRowsPerPageOptions={[10, 25, 50]}
                    paginationComponentOptions={{
                        rowsPerPageText: 'Baris per halaman',
                        rangeSeparatorText: 'dari',
                    }}
                    progressPending={loading}
                    progressComponent={<TableLoader />}
                    noDataComponent={<div className="px-5 py-12 text-sm text-slate-500">Belum ada data layanan.</div>}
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
                            {editing ? 'Edit Layanan' : 'Tambah Layanan'}
                        </h3>

                        {error && (
                            <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                {error}
                            </div>
                        )}

                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Kode Layanan<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="text"
                                    value={form.code}
                                    onChange={(event) => setForm({ ...form, code: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Nama Layanan<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="text"
                                    value={form.name}
                                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label className="sm:col-span-2">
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

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Durasi (menit)<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="number"
                                    min="1"
                                    value={form.duration_minutes}
                                    onChange={(event) => setForm({ ...form, duration_minutes: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label className="sm:col-span-2">
                                <span className="mb-1 block text-xs font-medium text-slate-600">Deskripsi</span>
                                <textarea
                                    rows={3}
                                    value={form.description}
                                    onChange={(event) => setForm({ ...form, description: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label className="sm:col-span-2 flex items-center gap-2">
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
                                onClick={closeModal}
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
        </div>
    );
}