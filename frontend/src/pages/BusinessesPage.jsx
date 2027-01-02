import { useMemo, useState } from 'react';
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
    table: { style: { minWidth: '640px' } },
    headRow: { style: { backgroundColor: '#f8fafc', minHeight: '44px' } },
    headCells: { style: { color: '#64748b', fontSize: '12px', fontWeight: '600' } },
    rows: { style: { color: '#334155', fontSize: '14px', minHeight: '52px' } },
    pagination: { style: { borderTop: '1px solid #e2e8f0', color: '#64748b', fontSize: '12px' } },
};

const STATUS_LABELS = {
    active: 'Aktif',
    inactive: 'Nonaktif',
    suspended: 'Ditangguhkan',
};

function slugify(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

async function fetchBusinesses() {
    const response = await api.get('/businesses');
    return response.data.data || [];
}

function BusinessExpandedRow({ data }) {
    const branches = data.branches || [];

    return (
        <div className="bg-slate-50 px-6 py-4">
            <h4 className="mb-3 text-sm font-semibold text-slate-900">Daftar Cabang</h4>
            {branches.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada cabang.</p>
            ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                        <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                            <tr>
                                <th className="px-4 py-2.5">Nama Cabang</th>
                                <th className="px-4 py-2.5">Kode</th>
                                <th className="px-4 py-2.5">Alamat</th>
                                <th className="px-4 py-2.5">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {branches.map((branch) => (
                                <tr key={branch.id} className="hover:bg-slate-50">
                                    <td className="px-4 py-2.5 font-medium text-slate-800">{branch.name}</td>
                                    <td className="px-4 py-2.5">{branch.code || '-'}</td>
                                    <td className="px-4 py-2.5">{branch.address || '-'}</td>
                                    <td className="px-4 py-2.5">
                                        {branch.is_active ? 'Aktif' : 'Nonaktif'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

const INITIAL_FORM = {
    name: '',
    slug: '',
    email: '',
    phone: '',
    address: '',
    logo: '',
    status: 'active',
    owner_name: '',
    owner_email: '',
    owner_password: '',
};

const INITIAL_BRANCH_FORM = {
    name: '',
    code: '',
    address: '',
    phone: '',
    is_active: true,
};

export default function BusinessesPage({
    title = 'Bisnis',
    subtitle = 'Kelola bisnis yang menggunakan aplikasi POS.',
    icon: Icon,
}) {
    const { user } = useAuth();
    const confirm = useConfirm();
    const queryClient = useQueryClient();

    const [search, setSearch] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(INITIAL_FORM);
    const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
    const [branchBusiness, setBranchBusiness] = useState(null);
    const [branchForm, setBranchForm] = useState(INITIAL_BRANCH_FORM);
    const [error, setError] = useState('');

    const {
        data: businesses = [],
        isPending: loading,
        error: queryError,
    } = useQuery({
        queryKey: ['module', '/businesses', user?.business_id],
        queryFn: fetchBusinesses,
    });

    const saveMutation = useMutation({
        mutationFn: async ({ editingRow, payload }) => {
            if (editingRow) {
                await api.put(`/businesses/${editingRow.id}`, payload);
            } else {
                await api.post('/businesses', payload);
            }
        },
        onSuccess: async (_data, variables) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', '/businesses'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['api-options', '/businesses'], refetchType: 'all' }),
            ]);
            toast.success(variables.editingRow ? 'Bisnis berhasil diperbarui.' : 'Bisnis berhasil ditambahkan.');
            setModalOpen(false);
        },
        onError: (requestError) => {
            const validation = requestError.response?.data?.errors;
            const message = validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal menyimpan bisnis.';
            setError(message);
            toast.error(message);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => api.delete(`/businesses/${id}`),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', '/businesses'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['api-options', '/businesses'], refetchType: 'all' }),
            ]);
            toast.success('Bisnis berhasil dihapus.');
        },
        onError: (requestError) => {
            const message = requestError.response?.data?.message || 'Gagal menghapus bisnis.';
            setError(message);
            toast.error(message);
        },
    });

    const branchMutation = useMutation({
        mutationFn: (payload) => api.post('/branches', payload),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', '/businesses'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['module', '/branches'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['api-options', '/branches'], refetchType: 'all' }),
            ]);
            toast.success('Cabang berhasil ditambahkan.');
            setBranchBusiness(null);
        },
        onError: (requestError) => {
            const validation = requestError.response?.data?.errors;
            const message = validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal menambahkan cabang.';
            setError(message);
            toast.error(message);
        },
    });

    const filteredRows = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return businesses;
        return businesses.filter((row) =>
            String(row.name || '').toLowerCase().includes(term)
            || String(row.slug || '').toLowerCase().includes(term)
            || String(row.email || '').toLowerCase().includes(term),
        );
    }, [businesses, search]);

    function openModal(row = null) {
        setEditing(row);
        setError('');
        setSlugManuallyEdited(Boolean(row));
        setForm(row
            ? {
                name: row.name || '',
                slug: row.slug || '',
                email: row.email || '',
                phone: row.phone || '',
                address: row.address || '',
                logo: row.logo || '',
                status: row.status || 'active',
                owner_name: '',
                owner_email: '',
                owner_password: '',
            }
            : INITIAL_FORM);
        setModalOpen(true);
    }

    function openBranchModal(business) {
        setBranchBusiness(business);
        setError('');
        setBranchForm(INITIAL_BRANCH_FORM);
    }

    function handleNameChange(value) {
        setForm((current) => ({
            ...current,
            name: value,
            slug: slugManuallyEdited ? current.slug : slugify(value),
        }));
    }

    async function handleSave(event) {
        event.preventDefault();
        setError('');

        const payload = {
            name: form.name.trim(),
            slug: form.slug.trim(),
            email: form.email || null,
            phone: form.phone || null,
            address: form.address || null,
            logo: form.logo || null,
            status: form.status,
        };

        if (!editing) {
            payload.owner_name = form.owner_name.trim();
            payload.owner_email = form.owner_email.trim();
            payload.owner_password = form.owner_password;
        }

        await saveMutation.mutateAsync({ editingRow: editing, payload });
    }

    async function handleSaveBranch(event) {
        event.preventDefault();
        if (!branchBusiness) return;
        setError('');

        await branchMutation.mutateAsync({
            business_id: branchBusiness.id,
            name: branchForm.name.trim(),
            code: branchForm.code.trim(),
            address: branchForm.address || null,
            phone: branchForm.phone || null,
            is_active: Boolean(branchForm.is_active),
        });
    }

    async function handleDelete(row) {
        const ok = await confirm({
            title: 'Hapus bisnis?',
            message: `Bisnis "${row.name}" akan dihapus. Lanjutkan?`,
            confirmText: 'Hapus',
            cancelText: 'Batal',
            variant: 'danger',
        });
        if (!ok) return;
        await deleteMutation.mutateAsync(row.id);
    }

    const columns = [
        { name: 'Nama Bisnis', selector: (row) => row.name, sortable: true, wrap: true },
        { name: 'Slug', selector: (row) => row.slug, sortable: true, wrap: true },
        { name: 'Email Bisnis', selector: (row) => row.email || '-', sortable: true, wrap: true },
        { name: 'Telepon Bisnis', selector: (row) => row.phone || '-', sortable: true },
        { name: 'Jumlah Cabang', selector: (row) => Number(row.branches_count ?? 0), sortable: true },
        { name: 'Jumlah Karyawan', selector: (row) => Number(row.employee_count ?? 0), sortable: true },
        { name: 'Status', selector: (row) => STATUS_LABELS[row.status] || row.status || '-', sortable: true },
        {
            button: true,
            width: '230px',
            cell: (row) => (
                <div className="flex justify-end gap-3 whitespace-nowrap">
                    <button
                        type="button"
                        onClick={() => openBranchModal(row)}
                        className="text-xs font-medium text-emerald-600 transition cursor-pointer hover:text-emerald-800"
                    >
                        Tambah Cabang
                    </button>
                    <button
                        type="button"
                        onClick={() => openModal(row)}
                        className="text-xs font-medium text-indigo-600 transition cursor-pointer hover:text-indigo-800"
                    >
                        Edit
                    </button>
                    <button
                        type="button"
                        onClick={() => handleDelete(row)}
                        className="text-xs font-medium text-rose-600 transition cursor-pointer hover:text-rose-800"
                    >
                        Hapus
                    </button>
                </div>
            ),
        },
    ];

    const exportColumns = useMemo(() => [
        { header: 'Nama Bisnis', value: (row) => row.name || '-', width: 24 },
        { header: 'Slug', value: (row) => row.slug || '-', width: 20 },
        { header: 'Email Bisnis', value: (row) => row.email || '-', width: 24 },
        { header: 'Telepon Bisnis', value: (row) => row.phone || '-', width: 18 },
        { header: 'Jumlah Cabang', value: (row) => Number(row.branches_count ?? 0), width: 16 },
        { header: 'Jumlah Karyawan', value: (row) => Number(row.employee_count ?? 0), width: 18 },
        { header: 'Status', value: (row) => STATUS_LABELS[row.status] || row.status || '-', width: 14 },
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
                    <ExportExcelButton rows={filteredRows} columns={exportColumns} fileName="bisnis" dateField="created_at" />
                    <button
                        type="button"
                        onClick={() => openModal()}
                        className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition cursor-pointer hover:bg-indigo-700"
                    >
                        <PlusIcon className="h-4 w-4" />
                        Tambah Bisnis
                    </button>
                </div>
            </div>

            {(error || queryError) && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {error || queryError?.response?.data?.message || 'Gagal memuat data bisnis.'}
                </div>
            )}

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-3">
                    <div className="relative w-full max-w-sm">
                        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Cari bisnis..."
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
                    expandableRowsComponent={BusinessExpandedRow}
                    pagination
                    paginationPerPage={10}
                    paginationRowsPerPageOptions={[10, 25, 50]}
                    paginationComponentOptions={{
                        rowsPerPageText: 'Baris per halaman',
                        rangeSeparatorText: 'dari',
                    }}
                    progressPending={loading}
                    progressComponent={<TableLoader />}
                    noDataComponent={<div className="px-5 py-12 text-sm text-slate-500">Belum ada data bisnis.</div>}
                    customStyles={DATA_TABLE_STYLES}
                    highlightOnHover
                    responsive
                    fixedHeader
                    fixedHeaderScrollHeight="520px"
                    persistTableHead
                />
            </div>

            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
                    <form onSubmit={handleSave} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-semibold text-slate-900">
                            {editing ? 'Edit Bisnis' : 'Tambah Bisnis'}
                        </h3>

                        {error && (
                            <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                {error}
                            </div>
                        )}

                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Nama Bisnis<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="text"
                                    value={form.name}
                                    onChange={(event) => handleNameChange(event.target.value)}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Slug<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="text"
                                    value={form.slug}
                                    onChange={(event) => {
                                        setSlugManuallyEdited(true);
                                        setForm((current) => ({ ...current, slug: event.target.value }));
                                    }}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">Email Bisnis</span>
                                <input
                                    type="email"
                                    value={form.email}
                                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">Telepon Bisnis</span>
                                <input
                                    type="text"
                                    value={form.phone}
                                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">Logo (URL)</span>
                                <input
                                    type="text"
                                    value={form.logo}
                                    onChange={(event) => setForm({ ...form, logo: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Status<span className="ml-1 text-red-600">*</span>
                                </span>
                                <select
                                    required
                                    value={form.status}
                                    onChange={(event) => setForm({ ...form, status: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                >
                                    <option value="active">Aktif</option>
                                    <option value="inactive">Nonaktif</option>
                                    <option value="suspended">Ditangguhkan</option>
                                </select>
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

                            {!editing && (
                                <>
                                    <label>
                                        <span className="mb-1 block text-xs font-medium text-slate-600">
                                            Nama Owner<span className="ml-1 text-red-600">*</span>
                                        </span>
                                        <input
                                            required
                                            type="text"
                                            value={form.owner_name}
                                            onChange={(event) => setForm({ ...form, owner_name: event.target.value })}
                                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                        />
                                    </label>

                                    <label>
                                        <span className="mb-1 block text-xs font-medium text-slate-600">
                                            Email Owner<span className="ml-1 text-red-600">*</span>
                                        </span>
                                        <input
                                            required
                                            type="email"
                                            value={form.owner_email}
                                            onChange={(event) => setForm({ ...form, owner_email: event.target.value })}
                                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                        />
                                    </label>

                                    <label className="sm:col-span-2">
                                        <span className="mb-1 block text-xs font-medium text-slate-600">
                                            Password Owner<span className="ml-1 text-red-600">*</span>
                                        </span>
                                        <input
                                            required
                                            type="password"
                                            value={form.owner_password}
                                            onChange={(event) => setForm({ ...form, owner_password: event.target.value })}
                                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                        />
                                    </label>
                                </>
                            )}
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

            {branchBusiness && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
                    <form onSubmit={handleSaveBranch} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-semibold text-slate-900">Tambah Cabang</h3>
                        <p className="mt-1 text-sm text-slate-500">{branchBusiness.name}</p>

                        {error && (
                            <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                {error}
                            </div>
                        )}

                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Nama Cabang<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="text"
                                    value={branchForm.name}
                                    onChange={(event) => setBranchForm({ ...branchForm, name: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Kode<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="text"
                                    value={branchForm.code}
                                    onChange={(event) => setBranchForm({ ...branchForm, code: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">Telepon</span>
                                <input
                                    type="text"
                                    value={branchForm.phone}
                                    onChange={(event) => setBranchForm({ ...branchForm, phone: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label className="flex items-center gap-2 self-end pb-2">
                                <input
                                    type="checkbox"
                                    checked={Boolean(branchForm.is_active)}
                                    onChange={(event) => setBranchForm({ ...branchForm, is_active: event.target.checked })}
                                    className="h-4 w-4"
                                />
                                <span className="text-sm text-slate-700">Cabang Aktif</span>
                            </label>

                            <label className="sm:col-span-2">
                                <span className="mb-1 block text-xs font-medium text-slate-600">Alamat</span>
                                <textarea
                                    rows={3}
                                    value={branchForm.address}
                                    onChange={(event) => setBranchForm({ ...branchForm, address: event.target.value })}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>
                        </div>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setBranchBusiness(null)}
                                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition cursor-pointer hover:bg-slate-100"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={branchMutation.isPending}
                                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition cursor-pointer hover:bg-indigo-700 disabled:opacity-60"
                            >
                                {branchMutation.isPending && <Spinner size="sm" className="text-white" />}
                                {branchMutation.isPending ? 'Menyimpan...' : 'Simpan'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
