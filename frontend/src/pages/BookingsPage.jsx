import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import DataTable from 'react-data-table-component';
import { toast } from 'sonner';
import { PlusIcon, SearchIcon } from '../components/Icons';
import ExportExcelButton from '../components/ExportExcelButton';
import { TableLoader } from '../components/Loading';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import api from '../lib/api';
import CreatableSelect from 'react-select/creatable';
import Select from 'react-select';

const DATA_TABLE_STYLES = {
    table: { style: { minWidth: '640px' } },
    headRow: { style: { backgroundColor: '#f8fafc', minHeight: '44px' } },
    headCells: { style: { color: '#64748b', fontSize: '12px', fontWeight: '600' } },
    rows: { style: { color: '#334155', fontSize: '14px', minHeight: '52px' } },
    pagination: { style: { borderTop: '1px solid #e2e8f0', color: '#64748b', fontSize: '12px' } },
};

const STATUS_OPTIONS = [
    ['pending', 'Menunggu'],
    ['confirmed', 'Dikonfirmasi'],
    ['in_progress', 'Sedang Berlangsung'],
    ['completed', 'Selesai'],
    ['cancelled', 'Dibatalkan'],
];

const STATUS_LABELS = {
    pending: { text: 'Menunggu', className: 'bg-yellow-50 text-yellow-700' },
    confirmed: { text: 'Dikonfirmasi', className: 'bg-blue-50 text-blue-700' },
    in_progress: { text: 'Sedang Berlangsung', className: 'bg-indigo-50 text-indigo-700' },
    completed: { text: 'Selesai', className: 'bg-emerald-50 text-emerald-700' },
    cancelled: { text: 'Dibatalkan', className: 'bg-red-50 text-red-700' },
};

function renderStatusBadge(value) {
    const badge = STATUS_LABELS[String(value).toLowerCase()];
    if (!badge) return value || '-';

    return (
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
            {badge.text}
        </span>
    );
}

function parseLocalDate(value) {
    if (!value) return null;
    const normalized = String(value).replace(' ', 'T').replace(/(\.\d+)?Z$/, '');
    const date = new Date(normalized);
    return Number.isNaN(date.getTime()) ? null : date;
}

function formatDateTime(start, end) {
    const startDate = parseLocalDate(start);
    if (!startDate) return '-';

    const day = String(startDate.getDate()).padStart(2, '0');
    const month = startDate.toLocaleDateString('id-ID', { month: 'long' });
    const year = startDate.getFullYear();

    const formatTime = (date) => date.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).replace('.', ':');

    const startTime = formatTime(startDate);

    if (!end) {
        return `${day} ${month} ${year}, ${startTime}`;
    }

    const endDate = parseLocalDate(end);
    if (!endDate) {
        return `${day} ${month} ${year}, ${startTime}`;
    }

    const endTime = formatTime(endDate);

    return `${day} ${month} ${year}, ${startTime} - ${endTime}`;
}

function formatRupiah(value) {
    if (value === null || value === undefined || value === '') return '-';
    return `Rp ${Number(value).toLocaleString('id-ID')}`;
}

function formatRupiahInput(value) {
    if (value === null || value === undefined || value === '') return '';
    const digits = String(value).replace(/\D/g, '');
    if (!digits) return '';
    return `Rp ${Number(digits).toLocaleString('id-ID')}`;
}

function parseRupiah(value) {
    const digits = String(value).replace(/\D/g, '');
    return digits ? Number(digits) : '';
}

function toDatetimeLocal(value) {
    if (!value) return '';
    return String(value).replace(' ', 'T').replace('Z', '').slice(0, 16);
}

function calculateEndAt(startAt, durationMinutes, sessions) {
    if (!startAt || !durationMinutes || !sessions) return '';
    const date = new Date(startAt);
    if (Number.isNaN(date.getTime())) return '';

    const totalMinutes = Number(durationMinutes) * Number(sessions);
    date.setMinutes(date.getMinutes() + totalMinutes);

    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function fetchApiData(endpoint) {
    const response = await api.get(endpoint);
    return response.data.data || [];
}

function loadSnapScript(url, clientKey) {
    return new Promise((resolve, reject) => {
        const existing = document.querySelector(`script[data-midtrans-snap="${clientKey}"]`);
        if (existing) {
            resolve();
            return;
        }

        const script = document.createElement('script');
        script.src = url;
        script.dataset.midtransSnap = clientKey;
        script.dataset.clientKey = clientKey;
        script.onload = resolve;
        script.onerror = () => reject(new Error('Gagal memuat Midtrans Snap.'));
        document.head.appendChild(script);
    });
}

function RowMenu({
    row,
    onPayDp,
    onUpdateStatus,
    onEdit,
    onCancel,
    cancelDisabled,
}) {
    const [open, setOpen] = useState(false);
    const [coords, setCoords] = useState({ top: 0, left: 0 });
    const buttonRef = useRef(null);
    const menuRef = useRef(null);

    const status = String(row.status).toLowerCase();
    const canPayDp = status === 'pending';
    const canUpdateStatus = !['pending', 'completed', 'cancelled'].includes(status);
    const canEdit = ['pending', 'confirmed'].includes(status);
    const canCancel = ['pending', 'confirmed'].includes(status);

    const actionCount = [canPayDp, canUpdateStatus, canEdit, canCancel].filter(Boolean).length;

    function toggleMenu(event) {
        event.stopPropagation();
        if (open) {
            setOpen(false);
            return;
        }
        const rect = buttonRef.current?.getBoundingClientRect();
        if (rect) {
            const menuWidth = 152;
            const spaceBelow = window.innerHeight - rect.bottom;
            const estimatedHeight = actionCount * 36 + 8;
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

    if (actionCount === 0) return null;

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
                    style={{ position: 'fixed', top: coords.top, left: coords.left, width: '152px', zIndex: 60 }}
                    className="overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
                >
                    {canPayDp && (
                        <button
                            type="button"
                            onClick={(event) => {
                                event.stopPropagation();
                                setOpen(false);
                                onPayDp(row);
                            }}
                            className="flex w-full cursor-pointer items-center px-3 py-2 text-left text-xs font-medium text-emerald-700 transition hover:bg-emerald-50"
                        >
                            Bayar DP
                        </button>
                    )}
                    {canUpdateStatus && (
                        <button
                            type="button"
                            onClick={(event) => {
                                event.stopPropagation();
                                setOpen(false);
                                onUpdateStatus(row);
                            }}
                            className="flex w-full cursor-pointer items-center px-3 py-2 text-left text-xs font-medium text-amber-700 transition hover:bg-amber-50"
                        >
                            Status
                        </button>
                    )}
                    {canEdit && (
                        <button
                            type="button"
                            onClick={(event) => {
                                event.stopPropagation();
                                setOpen(false);
                                onEdit(row);
                            }}
                            className="flex w-full cursor-pointer items-center px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700"
                        >
                            Edit
                        </button>
                    )}
                    {canCancel && (
                        <button
                            type="button"
                            disabled={cancelDisabled}
                            onClick={(event) => {
                                event.stopPropagation();
                                setOpen(false);
                                onCancel(row);
                            }}
                            className="flex w-full cursor-pointer items-center px-3 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                        >
                            Batal
                        </button>
                    )}
                </div>,
                document.body,
            )}
        </div>
    );
}

const INITIAL_FORM = {
    branch_id: '',
    customer_id: '',
    service_id: '',
    sessions: 1,
    user_id: '',
    start_at: '',
    end_at: '',
    price: '',
    is_dp: false,
    down_payment: '',
    status: 'pending',
    notes: '',
};

export default function BookingsPage({ title = 'Booking Layanan', subtitle = 'Kelola jadwal booking layanan pelanggan', icon: Icon }) {
    const { user } = useAuth();
    const confirm = useConfirm();
    const queryClient = useQueryClient();

    const isOwnerOrAdmin = ['owner', 'admin'].includes(user?.role);
    const isBranchStaff = ['manager', 'staff'].includes(user?.role);

    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [error, setError] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(INITIAL_FORM);
    const [creatingCustomer, setCreatingCustomer] = useState(false);
    const [newCustomer, setNewCustomer] = useState({ name: '', phone: '' });
    const [dpBooking, setDpBooking] = useState(null);
    const [dpAmount, setDpAmount] = useState('');
    const [dpError, setDpError] = useState('');
    const [statusBooking, setStatusBooking] = useState(null);
    const [nextStatus, setNextStatus] = useState('');
    const [statusError, setStatusError] = useState('');
    const minDownPayment = Math.ceil(Number(form.price || 0) * 0.3);

    const isAnyModalOpen = modalOpen || Boolean(dpBooking) || Boolean(statusBooking);

    useEffect(() => {
        if (!isAnyModalOpen) return undefined;
        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = originalOverflow;
        };
    }, [isAnyModalOpen]);

    // Data utama booking
    const {
        data: bookings = [],
        isPending: loading,
        error: queryError,
    } = useQuery({
        queryKey: ['service-bookings', user?.business_id, user?.branch_id],
        queryFn: () => fetchApiData('/service-bookings'),
        staleTime: 30_000,
    });

    // Opsi dropdown (di-fetch hanya saat modal dibuka)
    const { data: branches = [] } = useQuery({
        queryKey: ['api-options', '/branches', user?.business_id],
        queryFn: () => fetchApiData('/branches'),
        enabled: modalOpen && isOwnerOrAdmin,
        staleTime: 5 * 60_000,
    });

    const { data: customers = [] } = useQuery({
        queryKey: ['api-options', '/customers', user?.business_id],
        queryFn: () => fetchApiData('/customers'),
        enabled: modalOpen,
        staleTime: 5 * 60_000,
    });

    const { data: services = [] } = useQuery({
        queryKey: ['api-options', '/services', user?.business_id],
        queryFn: () => fetchApiData('/services'),
        enabled: modalOpen,
        staleTime: 5 * 60_000,
    });

    const { data: users = [] } = useQuery({
        queryKey: ['api-options', '/users', user?.business_id],
        queryFn: () => fetchApiData('/users'),
        enabled: modalOpen,
        staleTime: 5 * 60_000,
    });

    const staffOptions = useMemo(() => {
        const activeBranchId = isBranchStaff ? user?.branch_id : form.branch_id;
        return users.filter((employee) => {
            const isStaff = String(employee.role || '').toLowerCase() === 'staff';
            const sameBranch = !activeBranchId || String(employee.branch_id) === String(activeBranchId);
            return isStaff && sameBranch;
        });
    }, [users, isBranchStaff, user?.branch_id, form.branch_id]);

    const customerOptions = useMemo(() => (
        customers.map((customer) => ({
            value: customer.id,
            label: customer.phone ? `${customer.name} (${customer.phone})` : customer.name,
        }))
    ), [customers]);

    const selectedCustomer = useMemo(() => (
        customerOptions.find((option) => String(option.value) === String(form.customer_id)) || null
    ), [customerOptions, form.customer_id]);

    const serviceOptions = useMemo(() => (
        services.map((service) => ({
            value: service.id,
            label: `${service.name} (${service.duration_minutes} menit/sesi)`,
        }))
    ), [services]);

    const selectedServiceOption = useMemo(() => (
        serviceOptions.find((option) => String(option.value) === String(form.service_id)) || null
    ), [serviceOptions, form.service_id]);

    const createCustomerMutation = useMutation({
        mutationFn: async ({ name, phone }) => {
            const payload = { name, phone };
            if (['owner', 'manager', 'staff'].includes(user?.role)) {
                payload.business_id = user.business_id;
            }
            const response = await api.post('/customers', payload);
            return response.data.data;
        },
        onSuccess: async (created) => {
            await queryClient.invalidateQueries({ queryKey: ['api-options', '/customers', user?.business_id] });
            if (created?.id) {
                handleChange('customer_id', created.id);
            }
            setCreatingCustomer(false);
            setNewCustomer({ name: '', phone: '' });
            setError('');
        },
        onError: (requestError) => {
            const validation = requestError.response?.data?.errors;
            setError(validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal menambahkan pelanggan baru.');
        },
    });

    const saveMutation = useMutation({
        mutationFn: async ({ editingRow, payload }) => {
            if (editingRow) {
                await api.put(`/service-bookings/${editingRow.id}`, payload);
            } else {
                await api.post('/service-bookings', payload);
            }
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['service-bookings'] });
            toast.success('Booking berhasil disimpan.');
            closeModal();
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (row) => api.delete(`/service-bookings/${row.id}`),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['service-bookings'] });
            toast.success('Booking berhasil dibatalkan.');
        },
    });

    const payDpMutation = useMutation({
        mutationFn: async ({ bookingId, downPayment }) => {
            const [configResponse, paymentResponse] = await Promise.all([
                api.get('/payments/midtrans/config'),
                api.post(`/service-bookings/${bookingId}/pay-dp/snap`, {
                    down_payment: downPayment,
                }),
            ]);
            return {
                config: configResponse.data.data,
                payment: paymentResponse.data.data,
            };
        },
    });

    const updateStatusMutation = useMutation({
        mutationFn: ({ bookingId, status }) => api.put(`/service-bookings/${bookingId}`, { status }),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['service-bookings'] });
            toast.success('Status booking berhasil diperbarui.');
            setStatusBooking(null);
            setNextStatus('');
            setStatusError('');
        },
    });

    const filteredRows = useMemo(() => {
        const term = search.trim().toLowerCase();
        return bookings.filter((row) => {
            const matchesSearch = !term
                || JSON.stringify(row).toLowerCase().includes(term);
            const matchesStatus = !statusFilter
                || row.status === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [bookings, search, statusFilter]);

    function openDpModal(row) {
        const price = Number(row.price || 0);
        const minDp = Math.ceil(price * 0.3);
        const currentDp = Number(row.down_payment || 0);
        setDpBooking(row);
        setDpAmount(currentDp >= minDp ? currentDp : minDp);
        setDpError('');
    }

    async function handlePayDp(event) {
        event.preventDefault();
        if (!dpBooking) return;
        setDpError('');

        const price = Number(dpBooking.price || 0);
        const minDp = Math.ceil(price * 0.3);
        const amount = Number(dpAmount || 0);

        if (amount < minDp) {
            setDpError(`DP minimal adalah 30% (${formatRupiah(minDp)}).`);
            return;
        }
        if (price > 0 && amount > price) {
            setDpError(`DP tidak boleh melebihi total harga (${formatRupiah(price)}).`);
            return;
        }

        try {
            const { config, payment } = await payDpMutation.mutateAsync({
                bookingId: dpBooking.id,
                downPayment: amount,
            });
            await loadSnapScript(config.snap_url, config.client_key);

            const syncAndRefresh = async () => {
                try {
                    await api.get(`/payments/midtrans/status/${payment.transaction.id}`);
                } catch {
                    // Status akan disinkronkan oleh webhook Midtrans
                }
                await queryClient.invalidateQueries({ queryKey: ['service-bookings'] });
                setDpBooking(null);
                setDpAmount('');
                setDpError('');
            };

            window.snap.pay(payment.snap_token, {
                onSuccess: syncAndRefresh,
                onPending: syncAndRefresh,
                onError: syncAndRefresh,
                onClose: syncAndRefresh,
            });
        } catch (requestError) {
            const validation = requestError.response?.data?.errors;
            setDpError(validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal membuka pembayaran Midtrans.');
        }
    }

    function openStatusModal(row) {
        const current = String(row.status || 'pending').toLowerCase();
        const defaultNext = current === 'confirmed'
            ? 'in_progress'
            : current;
        setStatusBooking(row);
        setNextStatus(defaultNext);
        setStatusError('');
    }

    async function handleUpdateStatus(event) {
        event.preventDefault();
        if (!statusBooking || !nextStatus) return;
        setStatusError('');

        try {
            await updateStatusMutation.mutateAsync({ bookingId: statusBooking.id, status: nextStatus });
        } catch (requestError) {
            const validation = requestError.response?.data?.errors;
            setStatusError(validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal memperbarui status booking.');
        }
    }

    function openModal(row = null, autoDp = false) {
        if (row && !['pending', 'confirmed'].includes(String(row.status).toLowerCase())) {
            setError('Booking yang sedang berlangsung, selesai, atau dibatalkan tidak dapat diedit.');
            return;
        }

        setEditing(row);
        setError('');

        if (row) {
            const startMs = new Date(row.start_at).getTime();
            const endMs = new Date(row.end_at).getTime();
            const diffMinutes = Math.max(0, Math.round((endMs - startMs) / 60000));
            const duration = Number(row.service?.duration_minutes || 0);
            const calculatedSessions = duration > 0 && diffMinutes > 0
                ? Math.max(1, Math.round(diffMinutes / duration))
                : 1;

            const price = Number(row.price || 0);
            const minDp = Math.ceil(price * 0.3);
            const currentDp = Number(row.down_payment || 0);
            const hasDp = currentDp > 0 || autoDp;

            setForm({
                branch_id: row.branch_id ?? '',
                customer_id: row.customer_id ?? '',
                service_id: row.service_id ?? '',
                sessions: calculatedSessions,
                user_id: row.user_id ?? '',
                start_at: toDatetimeLocal(row.start_at),
                end_at: toDatetimeLocal(row.end_at),
                price: row.price ?? '',
                is_dp: hasDp,
                down_payment: autoDp
                    ? (currentDp >= minDp ? currentDp : minDp)
                    : (currentDp > 0 ? currentDp : ''),
                status: autoDp ? 'confirmed' : (row.status ?? 'pending'),
                notes: row.notes ?? '',
            });
        } else {
            setForm({
                ...INITIAL_FORM,
                branch_id: isBranchStaff ? (user?.branch_id ?? '') : '',
                user_id: '',
            });
        }

        setModalOpen(true);
    }

    function closeModal() {
        setModalOpen(false);
        setEditing(null);
        setError('');
        setCreatingCustomer(false);
        setNewCustomer({ name: '', phone: '' });
        setForm(INITIAL_FORM);
    }

    function handleChange(key, value) {
        setForm((current) => {
            const updated = { ...current, [key]: value };

            if (key === 'is_dp') {
                if (value) {
                    const minDp = Math.ceil(Number(current.price || 0) * 0.3);
                    updated.down_payment = Number(current.down_payment) >= minDp
                        ? current.down_payment
                        : (minDp || '');
                    updated.status = 'confirmed';
                } else {
                    updated.down_payment = '';
                    updated.status = 'pending';
                }
                return updated;
            }

            if (['service_id', 'sessions', 'start_at'].includes(key)) {
                const service = services.find((item) => String(item.id) === String(updated.service_id));
                const sessionCount = Math.max(1, Number(updated.sessions) || 1);

                if (service) {
                    if (key === 'service_id' || key === 'sessions') {
                        const totalPrice = Number(service.price || 0) * sessionCount;
                        updated.price = totalPrice;

                        if (updated.is_dp) {
                            updated.down_payment = Math.ceil(totalPrice * 0.3);
                        }
                    }

                    if (updated.start_at && service.duration_minutes) {
                        updated.end_at = calculateEndAt(
                            updated.start_at,
                            service.duration_minutes,
                            sessionCount,
                        );
                    }
                }
            }

            return updated;
        });
    }

    async function handleSave(event) {
        event.preventDefault();
        setError('');

        const priceInt = form.price !== '' && form.price !== null ? Number(form.price) : 0;
        const dpInt = form.is_dp && form.down_payment !== '' ? Number(form.down_payment) : 0;

        if (form.is_dp) {
            if (dpInt < minDownPayment) {
                setError(`Uang muka minimal 30% (${formatRupiah(minDownPayment)}).`);
                return;
            }
            if (priceInt > 0 && dpInt > priceInt) {
                setError(`Uang muka tidak boleh melebihi total harga (${formatRupiah(priceInt)}).`);
                return;
            }
        }

        const payload = {
            customer_id: form.customer_id || null,
            service_id: Number(form.service_id),
            start_at: form.start_at,
            end_at: form.end_at,
            price: priceInt,
            down_payment: dpInt,
            status: form.status,
            notes: form.notes || null,
        };

        if (['owner', 'manager', 'staff'].includes(user?.role)) {
            payload.business_id = user.business_id;
        }

        if (isBranchStaff) {
            payload.branch_id = user.branch_id;
            payload.user_id = form.user_id ? Number(form.user_id) : null;
        } else {
            payload.branch_id = form.branch_id ? Number(form.branch_id) : null;
            payload.user_id = form.user_id ? Number(form.user_id) : null;
        }

        try {
            await saveMutation.mutateAsync({ editingRow: editing, payload });
        } catch (requestError) {
            const validation = requestError.response?.data?.errors;
            setError(validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal menyimpan booking.');
        }
    }

    async function handleCancel(row) {
        const ok = await confirm({
            title: 'Batalkan booking?',
            message: `Booking #${row.id} (${row.service?.name || 'Layanan'}) akan dibatalkan. Lanjutkan?`,
            confirmText: 'Ya, Batalkan',
            cancelText: 'Kembali',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await updateStatusMutation.mutateAsync({
                bookingId: row.id,
                status: 'cancelled',
            });
        } catch (requestError) {
            const message = requestError.response?.data?.message || 'Gagal membatalkan booking.';
            setError(message);
            toast.error(message);
        }
    }

    function BookingExpandedRow({ data }) {
        const price = Number(data.price || 0);
        const dp = Number(data.down_payment || 0);
        const remaining = Math.max(0, price - dp);
        const isFullyPaid = price > 0 && dp >= price;

        return (
            <div className="border-b border-slate-200 bg-slate-50/80 px-6 py-4 text-sm">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                        <p className="text-xs font-medium text-slate-500">Cabang</p>
                        <p className="mt-0.5 text-slate-800">{data.branch?.name || '-'}</p>
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500">Pegawai</p>
                        <p className="mt-0.5 text-slate-800">{data.employee?.name || data.user?.name || '-'}</p>
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500">Harga</p>
                        <p className="mt-0.5 font-medium text-slate-900">{formatRupiah(price)}</p>
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500">DP Dibayar</p>
                        <div className="mt-0.5 flex items-center gap-2">
                            <span className="font-medium text-slate-900">{formatRupiah(dp)}</span>
                            {isFullyPaid && (
                                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                                    Lunas
                                </span>
                            )}
                        </div>
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500">Sisa Pembayaran</p>
                        <p className="mt-0.5 text-slate-800">
                            {isFullyPaid ? 'Rp 0' : formatRupiah(remaining)}
                        </p>
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500">No. Telepon Pelanggan</p>
                        <p className="mt-0.5 text-slate-800">{data.customer?.phone || '-'}</p>
                    </div>
                    <div className="sm:col-span-2">
                        <p className="text-xs font-medium text-slate-500">Catatan</p>
                        <p className="mt-0.5 whitespace-pre-wrap text-slate-800">{data.notes || '-'}</p>
                    </div>
                </div>
            </div>
        );
    }

    const columns = [
        {
            name: 'Pelanggan',
            selector: (row) => row.customer?.name || '-',
            sortable: true,
            wrap: true,
        },
        {
            name: 'Layanan',
            selector: (row) => row.service?.name || '-',
            sortable: true,
            wrap: true,
        },
        {
            name: 'Mulai - Selesai',
            width: 'auto',
            selector: (row) => row.start_at,
            sortable: true,
            wrap: true,
            cell: (row) => formatDateTime(row.start_at, row.end_at),
        },
        {
            name: 'Status',
            selector: (row) => row.status,
            sortable: true,
            cell: (row) => renderStatusBadge(row.status),
        },
        {
            name: '',
            button: true,
            allowOverflow: true,
            ignoreRowClick: true,
            width: '80px',
            cell: (row) => (
                <RowMenu
                    row={row}
                    onPayDp={openDpModal}
                    onUpdateStatus={openStatusModal}
                    onEdit={openModal}
                    onCancel={handleCancel}
                    cancelDisabled={updateStatusMutation.isPending}
                />
            ),
        },
    ];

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
                    <ExportExcelButton
                        rows={filteredRows}
                        columns={[
                            { header: 'Pelanggan', value: (row) => row.customer?.name || '-', width: 20 },
                            { header: 'Layanan', value: (row) => row.service?.name || '-', width: 22 },
                            { header: 'Cabang', value: (row) => row.branch?.name || '-', width: 18 },
                            { header: 'Pegawai', value: (row) => row.employee?.name || row.user?.name || '-', width: 18 },
                            { header: 'Jadwal', value: (row) => formatDateTime(row.start_at, row.end_at), width: 28 },
                            { header: 'Harga', value: (row) => Number(row.price || 0), width: 15 },
                            { header: 'DP Dibayar', value: (row) => Number(row.down_payment || 0), width: 15 },
                            { header: 'Status', value: (row) => STATUS_LABELS[String(row.status || '').toLowerCase()]?.text || row.status || '-', width: 16 },
                            { header: 'Catatan', value: (row) => row.notes || '-', width: 28 },
                        ]}
                        fileName="booking"
                        title="Export Data Booking"
                        dateField="start_at"
                    />
                    <button
                        type="button"
                        onClick={() => openModal()}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
                    >
                        <PlusIcon className="h-4 w-4" />
                        Tambah Booking
                    </button>
                </div>
            </div>

            {((error && !isAnyModalOpen) || queryError) && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {(!isAnyModalOpen && error) || queryError?.response?.data?.message || 'Gagal memuat data booking.'}
                </div>
            )}

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-3">
                    <div className="relative w-full max-w-sm">
                        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Cari pelanggan, layanan, atau status..."
                            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm"
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={(event) => setStatusFilter(event.target.value)}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700"
                    >
                        <option value="">Semua Status</option>
                        {STATUS_OPTIONS.map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                    {(search || statusFilter) && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearch('');
                                setStatusFilter('');
                            }}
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
                    expandableRows
                    expandableRowsComponent={BookingExpandedRow}
                    expandOnRowClicked
                    pagination
                    paginationPerPage={10}
                    paginationRowsPerPageOptions={[10, 25, 50]}
                    paginationComponentOptions={{
                        rowsPerPageText: 'Baris per halaman',
                        rangeSeparatorText: 'dari',
                    }}
                    progressPending={loading}
                    progressComponent={<TableLoader />}
                    noDataComponent={<div className="px-5 py-12 text-sm text-slate-500">Belum ada data booking.</div>}
                    customStyles={DATA_TABLE_STYLES}
                    highlightOnHover
                    responsive
                    fixedHeader
                    fixedHeaderScrollHeight="520px"
                    persistTableHead
                />
            </div>

            {dpBooking && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
                    <form onSubmit={handlePayDp} className="my-auto max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-semibold text-slate-900">Bayar DP Booking</h3>
                        <p className="mt-1 text-sm text-slate-500">
                            {dpBooking.customer?.name || '-'} — {dpBooking.service?.name || '-'}
                        </p>

                        <div className="mt-4 space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                            <div className="flex justify-between">
                                <span className="text-slate-500">Total Harga</span>
                                <span className="font-medium text-slate-900">{formatRupiah(dpBooking.price)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Minimal DP (30%)</span>
                                <span className="font-medium text-emerald-700">
                                    {formatRupiah(Math.ceil(Number(dpBooking.price || 0) * 0.3))}
                                </span>
                            </div>
                        </div>

                        {dpError && (
                            <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                {dpError}
                            </div>
                        )}

                        <label className="mt-4 block">
                            <span className="mb-1 block text-xs font-medium text-slate-600">
                                DP yang dibayarkan (min. 30%)<span className="ml-1 text-red-600">*</span>
                            </span>
                            <input
                                required
                                autoFocus
                                type="text"
                                inputMode="numeric"
                                value={formatRupiahInput(dpAmount)}
                                onChange={(event) => setDpAmount(parseRupiah(event.target.value))}
                                placeholder={`Min. ${formatRupiah(Math.ceil(Number(dpBooking.price || 0) * 0.3))}`}
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                            />
                            <span className="mt-1 block text-[11px] text-slate-500">
                                Pembayaran akan diproses melalui Midtrans Snap.
                            </span>
                        </label>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setDpBooking(null);
                                    setDpError('');
                                }}
                                className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-100"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={payDpMutation.isPending}
                                className="cursor-pointer rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
                            >
                                {payDpMutation.isPending ? 'Menyimpan...' : 'Bayar DP'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {statusBooking && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
                    <form onSubmit={handleUpdateStatus} className="my-auto max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-semibold text-slate-900">Update Status Booking</h3>
                        <p className="mt-1 text-sm text-slate-500">
                            {statusBooking.customer?.name || '-'} — {statusBooking.service?.name || '-'}
                        </p>

                        <div className="mt-4 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                            <span className="text-slate-500">Status saat ini</span>
                            {renderStatusBadge(statusBooking.status)}
                        </div>

                        {statusError && (
                            <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                {statusError}
                            </div>
                        )}

                        <label className="mt-4 block">
                            <span className="mb-1 block text-xs font-medium text-slate-600">
                                Status baru<span className="ml-1 text-red-600">*</span>
                            </span>
                            <select
                                required
                                value={nextStatus}
                                onChange={(event) => setNextStatus(event.target.value)}
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                            >
                                {STATUS_OPTIONS
                                    .filter(([value]) => {
                                        const isFullyPaid = Number(statusBooking.price || 0) > 0
                                            && Number(statusBooking.down_payment || 0) >= Number(statusBooking.price || 0);

                                        if (value === 'pending') return false;
                                        if (value === 'completed' && !isFullyPaid) return false;
                                        return true;
                                    })
                                    .map(([value, label]) => (
                                        <option key={value} value={value}>{label}</option>
                                    ))}
                            </select>
                            <span className="mt-1 block text-[11px] text-slate-500">
                                Status Selesai otomatis aktif setelah pelunasan di Kasir (POS).
                            </span>
                        </label>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setStatusBooking(null);
                                    setStatusError('');
                                }}
                                className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-100"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={updateStatusMutation.isPending}
                                className="cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
                            >
                                {updateStatusMutation.isPending ? 'Menyimpan...' : 'Simpan Status'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
                    <form onSubmit={handleSave} className="my-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-semibold text-slate-900">
                            {editing ? 'Edit Booking' : 'Tambah Booking'}
                        </h3>

                        {error && (
                            <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                {error}
                            </div>
                        )}

                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            {isOwnerOrAdmin && (
                                <label>
                                    <span className="mb-1 block text-xs font-medium text-slate-600">
                                        Cabang<span className="ml-1 text-red-600">*</span>
                                    </span>
                                    <select
                                        required
                                        value={form.branch_id}
                                        onChange={(event) => handleChange('branch_id', event.target.value)}
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                    >
                                        <option value="" hidden disabled>Pilih Cabang</option>
                                        {branches.map((branch) => (
                                            <option key={branch.id} value={branch.id}>{branch.name}</option>
                                        ))}
                                    </select>
                                </label>
                            )}

                            <div className="sm:col-span-2">
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Pelanggan<span className="ml-1 text-red-600">*</span>
                                </span>
                                <CreatableSelect
                                    isClearable
                                    isDisabled={createCustomerMutation.isPending}
                                    options={customerOptions}
                                    value={selectedCustomer}
                                    onChange={(selected) => {
                                        handleChange('customer_id', selected ? selected.value : '');
                                        setCreatingCustomer(false);
                                    }}
                                    onCreateOption={(inputValue) => {
                                        setError('');
                                        setCreatingCustomer(true);
                                        setNewCustomer({ name: inputValue.trim(), phone: '' });
                                    }}
                                    formatCreateLabel={(inputValue) => `Tambah pelanggan "${inputValue}"`}
                                    placeholder="Cari atau ketik nama pelanggan baru..."
                                    noOptionsMessage={() => 'Pelanggan tidak ditemukan'}
                                    className="text-sm"
                                />

                                {creatingCustomer && (
                                    <div className="mt-2 space-y-2 rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
                                        <p className="text-xs font-medium text-indigo-800">
                                            Pelanggan Baru (wajib isi nomor telepon)
                                        </p>
                                        <div className="grid gap-2 sm:grid-cols-2">
                                            <input
                                                type="text"
                                                value={newCustomer.name}
                                                onChange={(event) => setNewCustomer((prev) => ({ ...prev, name: event.target.value }))}
                                                placeholder="Nama pelanggan"
                                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                                            />
                                            <input
                                                type="tel"
                                                value={newCustomer.phone}
                                                onChange={(event) => setNewCustomer((prev) => ({ ...prev, phone: event.target.value }))}
                                                placeholder="08xxxxxxxxxx"
                                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                                            />
                                        </div>
                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setCreatingCustomer(false);
                                                    setNewCustomer({ name: '', phone: '' });
                                                }}
                                                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
                                            >
                                                Batal
                                            </button>
                                            <button
                                                type="button"
                                                disabled={createCustomerMutation.isPending || !newCustomer.name.trim() || !newCustomer.phone.trim()}
                                                onClick={() => createCustomerMutation.mutate({
                                                    name: newCustomer.name.trim(),
                                                    phone: newCustomer.phone.trim(),
                                                })}
                                                className="rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                                            >
                                                {createCustomerMutation.isPending ? 'Menyimpan...' : 'Simpan Pelanggan'}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="sm:col-span-2">
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Layanan<span className="ml-1 text-red-600">*</span>
                                </span>
                                <Select
                                    required
                                    isClearable
                                    options={serviceOptions}
                                    value={selectedServiceOption}
                                    onChange={(selected) => handleChange('service_id', selected ? selected.value : '')}
                                    placeholder="Pilih atau cari layanan..."
                                    noOptionsMessage={() => 'Layanan tidak ditemukan'}
                                    className="text-sm"
                                />
                            </div>

                            <label className="sm:col-span-2">
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Durasi (sesi)<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="number"
                                    min="1"
                                    step="1"
                                    value={form.sessions}
                                    onChange={(event) => handleChange('sessions', event.target.value)}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label className="sm:col-span-2">
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Pegawai (Staff)<span className="ml-1 text-red-600">*</span>
                                </span>
                                <select
                                    required
                                    value={form.user_id}
                                    onChange={(event) => handleChange('user_id', event.target.value)}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                >
                                    <option value="" hidden disabled>Pilih Staff</option>
                                    {staffOptions.map((employee) => (
                                        <option key={employee.id} value={employee.id}>{employee.name}</option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Mulai<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    type="datetime-local"
                                    value={form.start_at}
                                    onChange={(event) => handleChange('start_at', event.target.value)}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>

                            <label>
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Selesai<span className="ml-1 text-red-600">*</span>
                                </span>
                                <input
                                    required
                                    disabled
                                    type="datetime-local"
                                    value={form.end_at}
                                    onChange={(event) => handleChange('end_at', event.target.value)}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                                />
                            </label>

                            <label className="sm:col-span-2">
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Total
                                </span>
                                <input
                                    type="text"
                                    min="0"
                                    disabled
                                    value={formatRupiah(form.price)}
                                    onChange={(event) => handleChange('price', event.target.value)}
                                    placeholder="Otomatis dari layanan"
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                                />
                            </label>

                            <label className="sm:col-span-2 flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                                <input
                                    type="checkbox"
                                    checked={Boolean(form.is_dp)}
                                    onChange={(event) => handleChange('is_dp', event.target.checked)}
                                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                />
                                <span className="text-sm font-medium text-slate-700">
                                    Sudah bayar Uang Muka (DP)?
                                </span>
                            </label>

                            {form.is_dp && (
                                <label className="sm:col-span-2">
                                    <span className="mb-1 block text-xs font-medium text-slate-600">
                                        Uang Muka (min. 30%)<span className="ml-1 text-red-600">*</span>
                                    </span>
                                    <input
                                        required
                                        type="text"
                                        inputMode="numeric"
                                        value={formatRupiahInput(form.down_payment)}
                                        onChange={(event) => handleChange('down_payment', parseRupiah(event.target.value))}
                                        onBlur={() => {
                                            const currentDp = Number(form.down_payment || 0);
                                            if (minDownPayment > 0 && currentDp < minDownPayment) {
                                                handleChange('down_payment', minDownPayment);
                                            } else if (form.price > 0 && currentDp > Number(form.price)) {
                                                handleChange('down_payment', Number(form.price));
                                            }
                                        }}
                                        placeholder={minDownPayment ? `Min. ${formatRupiah(minDownPayment)}` : 'Masukkan nominal DP'}
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                    />
                                    {form.price > 0 && (
                                        <span className="mt-1 block text-[11px] text-slate-500">
                                            Minimal DP 30%: {formatRupiah(minDownPayment)} — Maksimal: {formatRupiah(form.price)}
                                        </span>
                                    )}
                                </label>
                            )}

                            <label className="sm:col-span-2">
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Status<span className="ml-1 text-red-600">*</span>
                                </span>
                                <select
                                    required
                                    value={form.status}
                                    onChange={(event) => handleChange('status', event.target.value)}
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                >
                                    {STATUS_OPTIONS.map(([value, label]) => (
                                        <option key={value} value={value}>{label}</option>
                                    ))}
                                </select>
                            </label>

                            <label className="sm:col-span-2">
                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                    Catatan
                                </span>
                                <textarea
                                    rows={3}
                                    value={form.notes}
                                    onChange={(event) => handleChange('notes', event.target.value)}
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
                                className="cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
                            >
                                {saveMutation.isPending ? 'Menyimpan...' : 'Simpan'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}