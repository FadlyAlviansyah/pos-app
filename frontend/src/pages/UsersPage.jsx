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

const ROLE_LEVEL = {
    staff: 0,
    manager: 1,
    owner: 2,
    admin: 3,
};

const ROLE_OPTIONS = [
    ['staff', 'Staff'],
    ['manager', 'Manager'],
    ['owner', 'Owner'],
    ['admin', 'Admin'],
];

const canManageRole = (row, user) => (
    (ROLE_LEVEL[user?.role] ?? -1) > (ROLE_LEVEL[row?.role] ?? -1)
);

async function fetchApiData(endpoint) {
    const response = await api.get(endpoint);
    return response.data.data || [];
}

const INITIAL_FORM = {
    name: '',
    email: '',
    password: '',
    role: 'staff',
    business_id: '',
    branch_id: '',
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

export default function UsersPage({
    title = 'Pengguna',
    subtitle = 'Kelola akun admin dan kasir yang dapat mengakses aplikasi.',
    icon: Icon,
}) {
    const { user } = useAuth();
    const confirm = useConfirm();
    const queryClient = useQueryClient();
    const isAdmin = user?.role === 'admin';
    const isManager = user?.role === 'manager';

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
        data: users = [],
        isPending: loading,
        error: queryError,
    } = useQuery({
        queryKey: ['module', '/users', user?.business_id],
        queryFn: () => fetchApiData('/users'),
    });

    const { data: businesses = [] } = useQuery({
        queryKey: ['api-options', '/businesses', user?.business_id],
        queryFn: () => fetchApiData('/businesses'),
        enabled: modalOpen && isAdmin,
        staleTime: 5 * 60_000,
    });

    const { data: branches = [] } = useQuery({
        queryKey: ['api-options', '/branches', user?.business_id],
        queryFn: () => fetchApiData('/branches'),
        enabled: modalOpen && !isManager,
        staleTime: 5 * 60_000,
    });

    const availableRoles = useMemo(
        () => ROLE_OPTIONS.filter(([role]) => ROLE_LEVEL[role] < (ROLE_LEVEL[user?.role] ?? -1)),
        [user?.role],
    );

    const saveMutation = useMutation({
        mutationFn: async ({ editingRow, payload }) => {
            if (editingRow) {
                await api.put(`/users/${editingRow.id}`, payload);
            } else {
                await api.post('/users', payload);
            }
        },
        onSuccess: async (_data, variables) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', '/users'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['api-options', '/users'], refetchType: 'all' }),
            ]);
            toast.success(variables.editingRow ? 'Pengguna berhasil diperbarui.' : 'Pengguna berhasil ditambahkan.');
            closeModal();
        },
        onError: (requestError) => {
            const validation = requestError.response?.data?.errors;
            const message = validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal menyimpan pengguna.';
            setError(message);
            toast.error(message);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => api.delete(`/users/${id}`),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', '/users'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['api-options', '/users'], refetchType: 'all' }),
            ]);
            toast.success('Pengguna berhasil dihapus.');
        },
        onError: (requestError) => {
            const message = requestError.response?.data?.message || 'Gagal menghapus pengguna.';
            setError(message);
            toast.error(message);
        },
    });

    const filteredRows = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return users;
        return users.filter((row) =>
            String(row.name || '').toLowerCase().includes(term)
            || String(row.email || '').toLowerCase().includes(term)
            || String(row.role || '').toLowerCase().includes(term),
        );
    }, [users, search]);

    function openModal(row = null) {
        setEditing(row);
        setError('');
        setForm(row
            ? {
                name: row.name || '',
                email: row.email || '',
                password: '',
                role: row.role || 'staff',
                business_id: row.business_id ?? '',
                branch_id: row.branch_id ?? '',
            }
            : {
                ...INITIAL_FORM,
                role: availableRoles[0]?.[0] || 'staff',
            });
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
            email: form.email.trim(),
            role: form.role,
        };

        if (form.password) {
            payload.password = form.password;
        }

        if (['owner', 'manager'].includes(user?.role)) {
            payload.business_id = user.business_id;
        } else if (form.business_id) {
            payload.business_id = Number(form.business_id);
        }

        if (isManager) {
            payload.branch_id = user.branch_id;
        } else if (form.branch_id) {
            payload.branch_id = Number(form.branch_id);
        }

        await saveMutation.mutateAsync({ editingRow: editing, payload });
    }

    async function handleDelete(row) {
        const ok = await confirm({
            title: 'Hapus pengguna?',
            message: `Pengguna "${row.name}" akan dihapus. Lanjutkan?`,
            confirmText: 'Hapus',
            cancelText: 'Batal',
            variant: 'danger',
        });
        if (!ok) return;
        await deleteMutation.mutateAsync(row.id);
    }

    const columns = [
        { name: 'Nama', selector: (row) => row.name, sortable: true, wrap: true },
        { name: 'Email', selector: (row) => row.email, sortable: true, wrap: true },
        { name: 'Role', selector: (row) => row.role, sortable: true, cell: (row) => <span className="capitalize">{row.role || '-'}</span> },
        { name: 'Cabang', selector: (row) => row.branch?.name || '-', sortable: true, wrap: true },
        {
            name: '',
            button: true,
            allowOverflow: true,
            ignoreRowClick: true,
            width: '80px',
            cell: (row) => {
                const allowed = canManageRole(row, user);
                if (!allowed) return null;

                return (
                    <RowMenu
                        row={row}
                        onEdit={openModal}
                        onDelete={handleDelete}
                    />
                );
            },
        },
    ];

    const exportColumns = useMemo(() => [
        { header: 'Nama', value: (row) => row.name || '-', width: 22 },
        { header: 'Email', value: (row) => row.email || '-', width: 26 },
        { header: 'Role', value: (row) => row.role || '-', width: 14 },
        { header: 'Cabang', value: (row) => row.branch?.name || '-', width: 20 },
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
                    <ExportExcelButton rows={filteredRows} columns={exportColumns} fileName="pengguna" dateField="created_at" />
                    <button
                        type="button"
                        onClick={() => openModal()}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
                    >
                        <PlusIcon className="h-4 w-4" />
                        Tambah Pengguna
                    </button>
                </div>
            </div>

            {((error && !modalOpen) || queryError) && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {(!modalOpen && error) || queryError?.response?.data?.message || 'Gagal memuat data pengguna.'}
                </div>
            )}

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-3">
                    <div className="relative w-full max-w-sm">
                        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Cari nama atau email pengguna..."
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
                    noDataComponent={<div className="px-5 py-12 text-sm text-slate-500">Belum ada data pengguna.</div>}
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
                            {editing ? 'Edit Pengguna' : 'Tambah Pengguna'}
                        </h3>

                        {error && (
                            <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                {error}
                            </div>
                        )}

                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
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
                                    Email<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="email"
                                    value={form.email}
                                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Password{!editing && <span className="ml-1 text-red-600">*</span>}
                                </span>
                                <input
                                    required={!editing}
                                    type="password"
                                    value={form.password}
                                    onChange={(event) => setForm({ ...form, password: event.target.value })}
                                    placeholder={editing ? 'Kosongkan jika tidak diubah' : ''}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Role<span className="ml-1 text-red-600">*</span>
                                </span>
                                <select
                                    required
                                    value={form.role}
                                    onChange={(event) => setForm({ ...form, role: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                >
                                    {availableRoles.map(([value, label]) => (
                                        <option key={value} value={value}>{label}</option>
                                    ))}
                                </select>
                            </label>

                            {isAdmin && (
                                <label>
                                    <span className="mb-1 block text-xs font-medium text-slate-600">Bisnis</span>
                                    <select
                                        value={form.business_id}
                                        onChange={(event) => setForm({ ...form, business_id: event.target.value })}
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                    >
                                        <option value="">Pilih Bisnis</option>
                                        {businesses.map((business) => (
                                            <option key={business.id} value={business.id}>{business.name}</option>
                                        ))}
                                    </select>
                                </label>
                            )}

                            {!isManager && (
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
                            )}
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