import { useEffect, useMemo, useState } from 'react';
import {
    useMutation,
    useQueries,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import DataTable from 'react-data-table-component';
import { toast } from 'sonner';
import { PlusIcon, SearchIcon } from '../components/Icons';
import ExportExcelButton from '../components/ExportExcelButton';
import { Spinner, TableLoader } from '../components/Loading';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import api from '../lib/api';

const DATA_TABLE_STYLES = {
    table: {
        style: {
            minWidth: '540px',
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

function getValue(row, path) {
    return path.split('.').reduce((value, key) => value?.[key], row);
}

function formatValue(key, value) {
    if (value === null || value === undefined || value === '') return '-';
    if (key === 'price' || key === 'total') {
        return `Rp ${Number(value).toLocaleString('id-ID')}`;
    }
    if (key === 'is_active') return value ? 'Aktif' : 'Nonaktif';
    if (key === 'start_at' || key === 'end_at') {
        return new Date(value).toLocaleString('id-ID');
    }
    if (key === 'status') {
        const statuses = {
            pending: 'Menunggu',
            confirmed: 'Dikonfirmasi',
            in_progress: 'Sedang Berlangsung',
            completed: 'Selesai',
            cancelled: 'Dibatalkan',
            active: 'Aktif',
            inactive: 'Nonaktif',
            suspended: 'Ditangguhkan',
        };
        return statuses[String(value).toLowerCase()] || String(value);
    }
    if (key === 'created_at') return new Date(value).toLocaleString('id-ID');
    return String(value);
}

function slugify(value) {
    return value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function toDatetimeLocal(value) {
    if (!value) return '';
    return String(value).replace(' ', 'T').replace('Z', '').slice(0, 16);
}

async function fetchApiData(endpoint) {
    const response = await api.get(endpoint);
    return response.data.data || [];
}

export default function ModulePage({ config, title, subtitle, icon: Icon }) {
    const { user } = useAuth();
    const confirm = useConfirm();
    const queryClient = useQueryClient();
    const [search, setSearch] = useState('');
    const [filterValue, setFilterValue] = useState('');
    const [error, setError] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({});
    const [rowActionRow, setRowActionRow] = useState(null);
    const [rowActionForm, setRowActionForm] = useState({});
    const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
    const {
        data: rows = [],
        isPending: loading,
        error: queryError,
    } = useQuery({
        queryKey: ['module', config.endpoint, user?.business_id],
        queryFn: () => fetchApiData(config.endpoint),
        staleTime: 30_000,
    });

    useEffect(() => {
        setSearch('');
        setFilterValue('');
    }, [config]);

    const visibleFields = useMemo(() => config.fields.filter((field) => {
        const hiddenForRoles = field[8] || [];
        return !hiddenForRoles.includes(user?.role);
    }), [config.fields, user?.role]);

    const optionEndpoints = useMemo(() => [
        ...new Set([
            ...visibleFields.map((field) => field[3]),
            ...(config.rowAction?.fields || []).map((field) => field[3]),
        ].filter(Boolean)),
    ], [visibleFields, config.rowAction]);

    const optionQueries = useQueries({
        queries: optionEndpoints.map((endpoint) => ({
            queryKey: ['api-options', endpoint, user?.business_id],
            queryFn: () => fetchApiData(endpoint),
            enabled: modalOpen || Boolean(rowActionRow),
            staleTime: 5 * 60_000,
        })),
    });

    const options = useMemo(() => Object.fromEntries(
        optionEndpoints.map((endpoint, index) => [
            endpoint,
            optionQueries[index]?.data || [],
        ]),
    ), [optionEndpoints, optionQueries]);

    const saveMutation = useMutation({
        mutationFn: async ({ editingRow, payload }) => {
            if (editingRow) {
                await api.put(`${config.endpoint}/${editingRow.id}`, payload);
            } else {
                await api.post(config.endpoint, payload);
            }
        },
        onSuccess: async (_data, variables) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', config.endpoint], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['api-options', config.endpoint], refetchType: 'all' }),
            ]);
            toast.success(variables.editingRow ? 'Data berhasil diperbarui.' : 'Data berhasil ditambahkan.');
            setModalOpen(false);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (row) => api.delete(`${config.endpoint}/${row.id}`),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', config.endpoint], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['api-options', config.endpoint], refetchType: 'all' }),
            ]);
            toast.success('Data berhasil dihapus.');
        },
    });

    const rowActionMutation = useMutation({
        mutationFn: (payload) => api.post(config.rowAction.endpoint, payload),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['module', config.endpoint] }),
                queryClient.invalidateQueries({ queryKey: ['module', config.rowAction.endpoint] }),
                queryClient.invalidateQueries({ queryKey: ['api-options', config.rowAction.endpoint] }),
                queryClient.invalidateQueries({ queryKey: ['inventory-balances'] }),
                queryClient.invalidateQueries({ queryKey: ['inventory-movements'] }),
            ]);
            toast.success(`${config.rowAction.label} berhasil disimpan.`);
            setRowActionRow(null);
        },
    });

    const filterKey = config?.filterKey || ['status', 'is_active', 'role', 'payment_method']
        .find((key) => config?.columns.some(([columnKey]) => columnKey === key));

    const filteredRows = useMemo(() => {
        const term = search.trim().toLowerCase();
        return rows.filter((row) => {
            const matchesSearch = !term
                || JSON.stringify(row).toLowerCase().includes(term);
            const matchesFilter = !filterValue
                || String(getValue(row, filterKey)) === filterValue;

            return matchesSearch && matchesFilter;
        });
    }, [rows, search, filterValue, filterKey]);

    const filterOptions = useMemo(() => {
        if (!filterKey) return [];

        const values = new Map();
        rows.forEach((row) => {
            const value = getValue(row, filterKey);
            if (value !== null && value !== undefined && value !== '') {
                values.set(String(value), formatValue(filterKey, value));
            }
        });

        return [...values].map(([value, label]) => ({ value, label }));
    }, [rows, filterKey]);

    const tableColumns = config ? [
        ...config.columns.map(([key, label, renderCell]) => ({
            name: label,
            selector: (row) => getValue(row, key),
            sortable: true,
            wrap: true,
            cell: (row) => {
                const value = getValue(row, key);
                return renderCell ? renderCell(value, row) : formatValue(key, value);
            },
        })),
        {
            button: true,
            width: config.rowAction ? '230px' : '120px',
            cell: (row) => {
                const canEdit = config.canEditRow ? config.canEditRow(row, user) : true;
                const canDelete = config.canDeleteRow ? config.canDeleteRow(row, user) : true;

                return (
                    <div className="flex justify-end gap-3">
                        {config.rowAction && (
                            <button type="button" onClick={() => openRowAction(row)} className="text-xs font-medium text-emerald-600 cursor-pointer transition hover:text-emerald-800">
                                {config.rowAction.label}
                            </button>
                        )}
                        {canEdit && (
                            <button type="button" onClick={() => openModal(row)} className="mr-3 text-xs font-medium text-indigo-600 cursor-pointer transition hover:text-indigo-800">Edit</button>
                        )}
                        {canDelete && (
                            <button type="button" onClick={() => deleteRow(row)} className="text-xs font-medium text-rose-600 cursor-pointer transition hover:text-rose-800">Hapus</button>
                        )}
                    </div>
                );
            },
        },
    ] : [];

    async function openModal(row = null) {
        setEditing(row);
        const initialForm = row ? { ...row } : { ...(config.defaults || {}) };

        if (row) {
            visibleFields.forEach(([key, , type]) => {
                if (type === 'datetime-local') {
                    initialForm[key] = toDatetimeLocal(row[key]);
                }
            });
        }

        setForm(initialForm);
        setSlugManuallyEdited(Boolean(row));
        setError('');

        setModalOpen(true);
    }

    function openRowAction(row) {
        setRowActionRow(row);
        setRowActionForm({ ...(config.rowAction.defaults || {}) });
        setError('');
    }

    async function saveRowAction(event) {
        event.preventDefault();
        setError('');

        const payload = config.rowAction.buildPayload(rowActionRow, rowActionForm);

        try {
            await rowActionMutation.mutateAsync(payload);
        } catch (requestError) {
            const validation = requestError.response?.data?.errors;
            const message = validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal menyimpan data.';
            setError(message);
            toast.error(message);
        }
    }

    function updateFormField(key, value) {
        if (config.slugSource === 'name' && key === 'name' && !slugManuallyEdited) {
            setForm((current) => ({
                ...current,
                name: value,
                slug: slugify(value),
            }));
            return;
        }

        if (config.slugSource && key === 'slug') {
            setSlugManuallyEdited(true);
        }

        setForm((current) => ({ ...current, [key]: value }));
    }

    async function saveRow(event) {
        event.preventDefault();
        setError('');

        const payload = {};
        visibleFields.forEach(([key, , type, , , , , createOnly = false]) => {
            if (createOnly && editing) return;
            if (form[key] === '' || form[key] === undefined || form[key] === null) return;
            if (type === 'checkbox') payload[key] = Boolean(form[key]);
            else if (type === 'number') payload[key] = Number(form[key]);
            else payload[key] = form[key];
        });

        const preparedPayload = config.preparePayload
            ? config.preparePayload(payload, user)
            : payload;

        try {
            await saveMutation.mutateAsync({ editingRow: editing, payload: preparedPayload });
        } catch (requestError) {
            const validation = requestError.response?.data?.errors;
            const message = validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal menyimpan data.';
            setError(message);
            toast.error(message);
        }
    }

    async function deleteRow(row) {
        const ok = await confirm({
            title: 'Hapus data?',
            message: `Data "${row.name || row.invoice_number || `#${row.id}`}" akan dihapus. Lanjutkan?`,
            confirmText: 'Hapus',
            cancelText: 'Batal',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await deleteMutation.mutateAsync(row);
        } catch (requestError) {
            const message = requestError.response?.data?.message || 'Gagal menghapus data.';
            setError(message);
            toast.error(message);
        }
    }

    const exportColumns = useMemo(() => [
        ...config.columns.map(([key, label]) => ({
            header: label,
            value: (row) => {
                const value = getValue(row, key);
                if (value === null || value === undefined || value === '') return '-';
                if (key === 'price' || key === 'total') return Number(value);
                if (key === 'is_active') return value ? 'Aktif' : 'Nonaktif';
                if (key === 'status') return formatValue('status', value);
                if (key === 'created_at' || key === 'start_at' || key === 'end_at') {
                    return new Date(value).toLocaleString('id-ID');
                }
                return String(value);
            },
        })),
        ...(config.columns.some(([key]) => key === 'created_at')
            ? []
            : [{
                header: 'Tanggal Dibuat',
                value: (row) => (row.created_at ? new Date(row.created_at).toLocaleString('id-ID') : '-'),
            }]),
    ], [config.columns]);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <Icon className="h-5 w-5" />
                    </div>
                    <div><h2 className="text-base font-semibold text-slate-900">{title}</h2><p className="text-sm text-slate-500">{subtitle}</p></div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    <ExportExcelButton
                        rows={filteredRows}
                        columns={exportColumns}
                        fileName={title || config.endpoint}
                        title={`Export ${title}`}
                        dateField={config.exportDateField || 'created_at'}
                    />
                    {config.actionLabel && (
                        <button type="button" onClick={() => openModal()} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition cursor-pointer hover:bg-indigo-700">
                            <PlusIcon className="h-4 w-4" />{config.actionLabel}
                        </button>
                    )}
                </div>
            </div>

            {(error || queryError) && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {error || queryError?.response?.data?.message || 'Gagal memuat data.'}
                </div>
            )}

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <DataTable
                    columns={tableColumns}
                    data={filteredRows}
                    keyField="id"
                    headerSeparator={false}
                    expandableRows={Boolean(config.expandableRowsComponent)}
                    expandableRowsComponent={config.expandableRowsComponent}
                    pagination
                    paginationPerPage={10}
                    paginationRowsPerPageOptions={[10, 25, 50]}
                    paginationComponentOptions={{
                        rowsPerPageText: 'Baris per halaman',
                        rangeSeparatorText: 'dari',
                    }}
                    progressPending={loading}
                    progressComponent={<TableLoader />}
                    noDataComponent={<div className="px-5 py-12 text-sm text-slate-500">Belum ada data.</div>}
                    subHeader={
                        <div className="flex w-full flex-wrap items-center gap-3 py-3">
                            {config.searchPlaceholder && (
                                <div className="relative w-full max-w-sm">
                                    <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                    <input
                                        value={search}
                                        onChange={(event) => setSearch(event.target.value)}
                                        placeholder={config.searchPlaceholder}
                                        className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm"
                                    />
                                </div>
                            )}
                            {(search || filterValue) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch('');
                                        setFilterValue('');
                                    }}
                                    className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
                                >
                                    Reset filter
                                </button>
                            )}
                        </div>
                    }
                    subHeaderAlign="left"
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
                    <form onSubmit={saveRow} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-semibold text-slate-900">{editing ? `Edit ${title}` : config.actionLabel}</h3>
                        {error && <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            {visibleFields.map(([key, label, type, endpoint, choices, required = false, requiredOnEdit = true, createOnly = false]) => {
                                if (createOnly && editing) return null;
                                const isRequired = required && (!editing || requiredOnEdit);
                                const fieldChoices = config.getFieldChoices
                                    ? config.getFieldChoices(key, user, editing)
                                    : null;

                                return (
                                    <label key={key} className={type === 'textarea' ? 'sm:col-span-2' : ''}>
                                        <span className="mb-1 block text-xs font-medium text-slate-600">
                                            {label}
                                            {isRequired && <span aria-hidden="true" className="ml-1 text-red-600">*</span>}
                                        </span>
                                        {type === 'select' ? (
                                            <select required={isRequired} value={form[key] ?? ''} onChange={(event) => updateFormField(key, event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                                                <option value="" hidden disabled>Pilih {label}</option>
                                                {(endpoint ? (options[endpoint] || []) : (fieldChoices || choices || [])).map((choice) => {
                                                    const [value, text] = endpoint ? [choice.id, choice.name || choice.invoice_number || choice.code] : choice;
                                                    return <option key={value} value={value}>{text}</option>;
                                                })}
                                            </select>
                                        ) : type === 'textarea' ? (
                                            <textarea required={isRequired} rows={3} value={form[key] ?? ''} onChange={(event) => updateFormField(key, event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                                        ) : type === 'checkbox' ? (
                                            <input required={isRequired} type="checkbox" checked={Boolean(form[key] ?? true)} onChange={(event) => updateFormField(key, event.target.checked)} className="mt-2 h-4 w-4" />
                                        ) : (
                                            <input required={isRequired} type={type} value={form[key] ?? ''} onChange={(event) => updateFormField(key, event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                                        )}
                                    </label>
                                );
                            })}
                        </div>
                        <div className="mt-6 flex justify-end gap-3">
                            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition cursor-pointer hover:bg-slate-100 hover:text-slate-600">Batal</button>
                            <button type="submit" disabled={saveMutation.isPending} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition cursor-pointer hover:bg-indigo-700 disabled:opacity-60">
                                {saveMutation.isPending && <Spinner size="sm" className="text-white" />}
                                {saveMutation.isPending ? 'Menyimpan...' : 'Simpan'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {rowActionRow && config.rowAction && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
                    <form onSubmit={saveRowAction} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-semibold text-slate-900">{config.rowAction.label}</h3>
                        <p className="mt-1 text-sm text-slate-500">
                            {config.rowAction.contextLabel
                                ? config.rowAction.contextLabel(rowActionRow)
                                : rowActionRow.name}
                        </p>
                        {error && <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            {config.rowAction.fields.map(([key, label, type, endpoint, choices, required = false]) => (
                                <label key={key} className={type === 'textarea' ? 'sm:col-span-2' : ''}>
                                    <span className="mb-1 block text-xs font-medium text-slate-600">
                                        {label}
                                        {required && <span aria-hidden="true" className="ml-1 text-red-600">*</span>}
                                    </span>
                                    {type === 'select' ? (
                                        <select required={required} value={rowActionForm[key] ?? ''} onChange={(event) => setRowActionForm({ ...rowActionForm, [key]: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                                            <option value="" hidden disabled>Pilih {label}</option>
                                            {(endpoint ? (options[endpoint] || []) : choices || []).map((choice) => {
                                                const [value, text] = endpoint ? [choice.id, choice.name || choice.invoice_number || choice.code] : choice;
                                                return <option key={value} value={value}>{text}</option>;
                                            })}
                                        </select>
                                    ) : type === 'textarea' ? (
                                        <textarea required={required} rows={3} value={rowActionForm[key] ?? ''} onChange={(event) => setRowActionForm({ ...rowActionForm, [key]: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                                    ) : type === 'checkbox' ? (
                                        <input required={required} type="checkbox" checked={Boolean(rowActionForm[key] ?? true)} onChange={(event) => setRowActionForm({ ...rowActionForm, [key]: event.target.checked })} className="mt-2 h-4 w-4" />
                                    ) : (
                                        <input required={required} type={type} value={rowActionForm[key] ?? ''} onChange={(event) => setRowActionForm({ ...rowActionForm, [key]: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                                    )}
                                </label>
                            ))}
                        </div>
                        <div className="mt-6 flex justify-end gap-3">
                            <button type="button" onClick={() => setRowActionRow(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition cursor-pointer hover:bg-slate-100 hover:text-slate-600">Batal</button>
                            <button type="submit" disabled={saveMutation.isPending} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition cursor-pointer hover:bg-indigo-700 disabled:opacity-60">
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

