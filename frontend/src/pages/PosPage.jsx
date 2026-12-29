import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
    CashRegisterIcon,
    PlusIcon,
    SearchIcon,
} from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

async function fetchApiData(endpoint) {
    const response = await api.get(endpoint);
    return response.data.data || [];
}

function formatRupiah(value) {
    return `Rp ${value.toLocaleString('id-ID')}`;
}

export default function PosPage() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const canSwitchBranch = ['admin', 'owner'].includes(user?.role);
    const [selectedBranchId, setSelectedBranchId] = useState(() => {
        if (user?.branch_id) return String(user.branch_id);
        return localStorage.getItem('pos_last_branch_id') || '';
    });
    const [search, setSearch] = useState('');
    const [activeCategory, setActiveCategory] = useState('Semua');
    const [cart, setCart] = useState([]);
    const [customerSearch, setCustomerSearch] = useState('');
    const [selectedCustomerId, setSelectedCustomerId] = useState('');
    const [customerModalOpen, setCustomerModalOpen] = useState(false);
    const [customerSaving, setCustomerSaving] = useState(false);
    const [customerForm, setCustomerForm] = useState({
        name: '',
        phone: '',
        email: '',
        address: '',
    });
    const [redeemedPoints, setRedeemedPoints] = useState(0);
    const [bookingModalOpen, setBookingModalOpen] = useState(false);
    const [error, setError] = useState('');

    const { data: branches = [] } = useQuery({
        queryKey: ['api-options', '/branches', user?.business_id],
        queryFn: () => fetchApiData('/branches'),
        enabled: canSwitchBranch,
        staleTime: 10 * 60_000, // 10 menit (jarang berubah)
    });

    useEffect(() => {
        if (canSwitchBranch && !selectedBranchId && branches[0]?.id) {
            setSelectedBranchId(String(branches[0].id));
        }

        if (selectedBranchId) {
            localStorage.setItem('pos_last_branch_id', String(selectedBranchId));
        }
    }, [canSwitchBranch, selectedBranchId, branches]);

    const branchReady = !canSwitchBranch || Boolean(selectedBranchId);
    const productUrl = selectedBranchId ? `/products?branch_id=${selectedBranchId}` : '/products';

    const {
        data: products = [],
        isPending: productsPending,
        error: productsError,
    } = useQuery({
        queryKey: ['module', '/products', user?.business_id, selectedBranchId],
        queryFn: () => fetchApiData(productUrl),
        enabled: branchReady,
        staleTime: 60_000, // 1 menit
        placeholderData: (prev) => prev, // tampilan tidak blank saat ganti cabang
    });

    const { data: categories = [] } = useQuery({
        queryKey: ['api-options', '/categories', user?.business_id],
        queryFn: () => fetchApiData('/categories'),
        enabled: branchReady,
        staleTime: 10 * 60_000,
    });

    const { data: customers = [] } = useQuery({
        queryKey: ['api-options', '/customers', user?.business_id],
        queryFn: () => fetchApiData('/customers'),
        enabled: branchReady,
        staleTime: 2 * 60_000, // 2 menit
    });

    const { data: rawBookings = [] } = useQuery({
        queryKey: ['service-bookings', user?.business_id, selectedBranchId],
        queryFn: () => fetchApiData(
            selectedBranchId
                ? `/service-bookings?branch_id=${selectedBranchId}`
                : '/service-bookings',
        ),
        enabled: branchReady, // atau ubah jadi: branchReady && bookingModalOpen jika tidak perlu badge jumlah
        staleTime: 30_000,
    });

    const { data: settingData } = useQuery({
        queryKey: ['settings', user?.business_id],
        queryFn: async () => {
            const response = await api.get('/settings');
            return response.data.data || null;
        },
        enabled: branchReady,
        staleTime: 10 * 60_000,
    });

    const taxRate = Number(settingData?.business?.tax_rate ?? 0);
    const bookings = useMemo(
        () => rawBookings.filter((booking) => {
            const remaining = Number(booking.price || 0) - Number(booking.down_payment || 0);
            return ['confirmed', 'in_progress'].includes(String(booking.status).toLowerCase())
                && remaining > 0
                && (!selectedBranchId || String(booking.branch_id) === String(selectedBranchId));
        }),
        [rawBookings, selectedBranchId],
    );
    const loading = branchReady && productsPending;

    useEffect(() => {
        if (productsError) {
            setError(productsError.response?.data?.message || 'Gagal memuat data kasir.');
        }
    }, [productsError]);

    useEffect(() => {
        setCart([]);
    }, [selectedBranchId]);

    const categoryNames = ['Semua', ...new Set(
        categories
            .map((category) => category.name)
            .filter((name) => Boolean(name)),
    )];
    const filteredCustomers = useMemo(() => {
        const query = customerSearch.trim().toLowerCase();
        if (!query) return customers.slice(0, 6);
        return customers.filter((customer) =>
            customer.name?.toLowerCase().includes(query)
            || customer.phone?.toLowerCase().includes(query),
        ).slice(0, 6);
    }, [customers, customerSearch]);
    const selectedCustomer = customers.find(
        (customer) => String(customer.id) === String(selectedCustomerId),
    );

    const filteredProducts = useMemo(() => {
        return products.filter((product) => {
            if (!product.is_active || product.stock <= 0) return false;
            const matchCategory =
                activeCategory === 'Semua' ||
                product.category?.name === activeCategory;
            const query = search.trim().toLowerCase();
            const matchSearch =
                !query ||
                product.name.toLowerCase().includes(query) ||
                product.sku.toLowerCase().includes(query);

            return matchCategory && matchSearch;
        });
    }, [products, search, activeCategory]);

    function addBookingToCart(booking) {
        const cartKey = `booking-${booking.id}`;
        const remaining = Math.max(0, Number(booking.price || 0) - Number(booking.down_payment || 0));

        setCart((prev) => {
            if (prev.some((item) => item.id === cartKey)) {
                return prev;
            }
            return [
                ...prev,
                {
                    id: cartKey,
                    booking_id: booking.id,
                    type: 'booking',
                    name: `Pelunasan: ${booking.service?.name || 'Layanan'}`,
                    sku: `BKG-${booking.id}`,
                    price: remaining,
                    stock: 1,
                    qty: 1,
                },
            ];
        });

        if (booking.customer_id && !selectedCustomerId) {
            setSelectedCustomerId(String(booking.customer_id));
            if (booking.customer?.name) {
                setCustomerSearch(booking.customer.name);
            }
        }

        setBookingModalOpen(false);
    }

    function addToCart(product) {
        if (product.stock <= 0) return;
        setCart((prev) => {
            const existing = prev.find((item) => item.id === product.id);
            if (existing) {
                if (existing.qty >= product.stock) return prev;
                return prev.map((item) =>
                    item.id === product.id
                        ? { ...item, qty: item.qty + 1 }
                        : item,
                );
            }
            return [...prev, { ...product, qty: 1 }];
        });
    }

    function updateQty(productId, delta) {
        setCart((prev) =>
            prev
                .map((item) =>
                    item.id === productId
                        ? {
                            ...item,
                            qty: delta > 0
                                ? Math.min(item.qty + delta, item.stock)
                                : item.qty + delta,
                        }
                        : item,
                )
                .filter((item) => item.qty > 0),
        );
    }

    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const tax = subtotal * (taxRate / 100);
    const grossTotal = subtotal + tax;
    const maxRedeemablePoints = selectedCustomer
        ? Math.min(Number(selectedCustomer.points || 0), Math.floor(grossTotal))
        : 0;
    const validRedeemedPoints = Math.min(redeemedPoints, maxRedeemablePoints);
    const total = Math.max(0, grossTotal - validRedeemedPoints);
    const pointsEarned = selectedCustomer ? Math.floor(total / 1000) * 10 : 0;

    async function createCustomer(event) {
        event.preventDefault();
        setCustomerSaving(true);
        setError('');

        try {
            const response = await api.post('/customers', {
                name: customerForm.name,
                phone: customerForm.phone,
                email: customerForm.email || null,
                address: customerForm.address || null,
                points: 0,
                branch_id: selectedBranchId ? Number(selectedBranchId) : null,
            });
            const customer = response.data.data;
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['api-options', '/customers'], refetchType: 'all' }),
                queryClient.invalidateQueries({ queryKey: ['module', '/customers'], refetchType: 'all' }),
            ]);
            setSelectedCustomerId(String(customer.id));
            setCustomerSearch(customer.name);
            setCustomerForm({ name: '', phone: '', email: '', address: '' });
            setCustomerModalOpen(false);
        } catch (requestError) {
            const validation = requestError.response?.data?.errors;
            setError(validation
                ? Object.values(validation).flat().join(' ')
                : requestError.response?.data?.message || 'Gagal menyimpan pelanggan.');
        } finally {
            setCustomerSaving(false);
        }
    }

    function openOnlineCheckout() {
        if (selectedBranchId) {
            localStorage.setItem('pos_checkout_branch_id', String(selectedBranchId));
        } else {
            localStorage.removeItem('pos_checkout_branch_id');
        }
    
        if (selectedCustomerId) {
            localStorage.setItem('pos_checkout_customer_id', String(selectedCustomerId));
        } else {
            localStorage.removeItem('pos_checkout_customer_id');
        }
    
        localStorage.setItem('pos_checkout_cart', JSON.stringify(
            cart.map((item) => ({
                id: item.id,
                booking_id: item.booking_id ?? null,
                type: item.type || 'product',
                name: item.name,
                sku: item.sku,
                price: item.price,
                stock: item.stock,
                qty: item.qty,
            })),
        ));
    
        if (selectedCustomerId && validRedeemedPoints > 0) {
            localStorage.setItem('pos_checkout_redeemed_points', String(validRedeemedPoints));
        } else {
            localStorage.removeItem('pos_checkout_redeemed_points');
        }
    
        navigate('/checkout');
    }

    return (
        <div className="grid gap-6 lg:grid-cols-6">
            <div className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-xs">
                {categoryNames.map((category) => (
                    <button 
                        key={category}
                        type="button"
                        onClick={() => setActiveCategory(category)}
                        className={`flex items-center justify-between border-b border-slate-200 px-5 py-4 cursor-pointer text-xs font-medium transition ${
                            activeCategory === category
                                ? 'bg-indigo-50 text-indigo-600'
                                : 'text-slate-700 hover:bg-slate-50'
                        }`}
                    >
                            {category}
                    </button>
                ))}
            </div>

            <div className="space-y-4 lg:col-span-3">
                {error && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                        {error}
                    </div>
                )}
                <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative flex-1">
                        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Cari nama produk, layanan, atau SKU..."
                            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={() => setBookingModalOpen(true)}
                        className="shrink-0 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 transition cursor-pointer hover:bg-indigo-100"
                    >
                        Tarik Booking ({bookings.length})
                    </button>
                    {canSwitchBranch ? (
                        <select
                            value={selectedBranchId}
                            onChange={(event) => setSelectedBranchId(event.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                            {branches.map((branch) => (
                                <option key={branch.id} value={branch.id}>
                                    {branch.name}
                                </option>
                            ))}
                        </select>
                    ) : user?.branch?.name ? (
                        <span className="shrink-0 rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700">
                            {user.branch.name}
                        </span>
                    ) : null}

                    {bookingModalOpen && (
                        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
                            <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="text-lg font-semibold text-slate-900">
                                            Pilih Booking untuk Pelunasan
                                        </h3>
                                        <p className="mt-0.5 text-xs text-slate-500">
                                            Menampilkan booking berstatus Dikonfirmasi / Sedang Berlangsung.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setBookingModalOpen(false)}
                                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                                    >
                                        Tutup
                                    </button>
                                </div>

                                <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">
                                    {bookings.length === 0 ? (
                                        <p className="py-6 text-center text-sm text-slate-500">
                                            Tidak ada booking yang siap dilunasi.
                                        </p>
                                    ) : (
                                        bookings.map((booking) => {
                                            const price = Number(booking.price || 0);
                                            const dp = Number(booking.down_payment || 0);
                                            const remaining = Math.max(0, price - dp);
                                            const inCart = cart.some((item) => item.id === `booking-${booking.id}`);

                                            return (
                                                <div
                                                    key={booking.id}
                                                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"
                                                >
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm font-medium text-slate-900">
                                                            {booking.customer?.name || '-'} — {booking.service?.name || 'Layanan'}
                                                        </p>
                                                        <p className="text-xs text-slate-500">
                                                            Total: {formatRupiah(price)} · DP: {formatRupiah(dp)}
                                                        </p>
                                                    </div>
                                                    <div className="shrink-0 text-right">
                                                        <p className="text-sm font-semibold text-indigo-600">
                                                            {formatRupiah(remaining)}
                                                        </p>
                                                        <button
                                                            type="button"
                                                            disabled={inCart}
                                                            onClick={() => addBookingToCart(booking)}
                                                            className="mt-1 rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700 disabled:bg-slate-300"
                                                        >
                                                            {inCart ? 'Di Keranjang' : 'Pilih'}
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {customerModalOpen && (
                        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
                            <form
                                onSubmit={createCustomer}
                                className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
                            >
                                <h3 className="text-lg font-semibold text-slate-900">
                                    Tambah Pelanggan Baru
                                </h3>
                                <p className="mt-1 text-xs text-slate-500">
                                    Pelanggan yang disimpan dapat dipilih dan dikumpulkan poinnya.
                                </p>

                                <div className="mt-5 space-y-4">
                                    <label className="block text-xs font-medium text-slate-600">
                                        Nama
                                        <span aria-hidden="true" className="ml-1 text-red-600">*</span>
                                        <input
                                            type="text"
                                            required
                                            value={customerForm.name}
                                            onChange={(event) => setCustomerForm({
                                                ...customerForm,
                                                name: event.target.value,
                                            })}
                                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                        />
                                    </label>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Nomor Telepon
                                        <span aria-hidden="true" className="ml-1 text-red-600">*</span>
                                        <input
                                            type="number"
                                            required
                                            value={customerForm.phone}
                                            onChange={(event) => setCustomerForm({
                                                ...customerForm,
                                                phone: event.target.value,
                                            })}
                                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                        />
                                    </label>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Email
                                        <input
                                            type="email"
                                            value={customerForm.email}
                                            onChange={(event) => setCustomerForm({
                                                ...customerForm,
                                                email: event.target.value,
                                            })}
                                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                        />
                                    </label>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Alamat
                                        <textarea
                                            rows={3}
                                            value={customerForm.address}
                                            onChange={(event) => setCustomerForm({
                                                ...customerForm,
                                                address: event.target.value,
                                            })}
                                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                        />
                                    </label>
                                </div>

                                <div className="mt-6 flex justify-end gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setCustomerModalOpen(false)}
                                        className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={customerSaving}
                                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                                    >
                                        {customerSaving ? 'Menyimpan...' : 'Simpan & Pilih'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {loading ? (
                        <div className="col-span-full rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                            Memuat produk...
                        </div>
                    ) : filteredProducts.length === 0 ? (
                        <div className="col-span-full rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                            Tidak ada produk yang tersedia.
                        </div>
                    ) : filteredProducts.map((product) => (
                        <button
                            key={product.id}
                            type="button"
                            onClick={() => addToCart(product)}
                            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-300 hover:shadow-xs"
                        >
                            <div>
                                <div className="flex items-start justify-between gap-2">
                                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                        {product.category?.name || 'Tanpa kategori'}
                                    </span>
                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                                        <PlusIcon className="h-3.5 w-3.5" />
                                    </span>
                                </div>
                                <h3 className="mt-3 text-sm font-semibold text-slate-900">
                                    {product.name}
                                </h3>
                                <p className="text-xs text-slate-500">
                                    {product.sku}
                                </p>
                            </div>
                            <p className="mt-4 text-sm font-semibold text-indigo-600">
                                {formatRupiah(product.price)}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">Stok: {product.stock}</p>
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-2">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                    <div className="flex items-center gap-2">
                        <CashRegisterIcon className="h-4 w-4 text-indigo-600" />
                        <h2 className="text-sm font-semibold text-slate-900">
                            Keranjang Pesanan
                        </h2>
                    </div>
                    {cart.length > 0 && (
                        <button
                            type="button"
                            onClick={() => {
                                setCart([]);
                                setRedeemedPoints(0);
                            }}
                            className="text-xs font-medium text-rose-600 hover:text-rose-700"
                        >
                            Kosongkan
                        </button>
                    )}
                </div>

                <div className="flex-1 p-5">
                    <div className="mb-4 rounded-lg border border-slate-200 p-3">
                        <div className="flex items-center justify-between">
                            <label className="block text-xs font-medium text-slate-600">
                                Pelanggan Terdaftar
                            </label>
                            <button
                                type="button"
                                onClick={() => setCustomerModalOpen(true)}
                                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                            >
                                + Pelanggan Baru
                            </button>
                        </div>
                        <label className="block">
                            <div className="relative mt-1">
                                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={customerSearch}
                                    onChange={(event) => setCustomerSearch(event.target.value)}
                                    placeholder="Cari nama atau nomor telepon..."
                                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
                                />
                            </div>
                        </label>
                        {customerSearch.trim() !== '' && (
                            <div className="mt-2 max-h-36 overflow-y-auto rounded-lg border border-slate-200">
                                {filteredCustomers.length === 0 ? (
                                    <p className="px-3 py-2 text-xs text-slate-500">Pelanggan tidak ditemukan.</p>
                                ) : filteredCustomers.map((customer) => (
                                    <button
                                        type="button"
                                        key={customer.id}
                                        onClick={() => {
                                            setSelectedCustomerId(String(customer.id));
                                            setCustomerSearch(customer.name);
                                        }}
                                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50"
                                    >
                                        <span>
                                            <span className="block font-medium text-slate-800">{customer.name}</span>
                                            <span className="text-slate-500">{customer.phone || '-'}</span>
                                        </span>
                                        <span className="text-indigo-600">{customer.points || 0} poin</span>
                                    </button>
                                ))}
                            </div>
                        )}
                        {selectedCustomer && (
                            <div className="mt-2 space-y-2 border-t border-slate-100 pt-2 text-xs">
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-600">
                                        {selectedCustomer.name} ({selectedCustomer.points || 0} poin)
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelectedCustomerId('');
                                            setCustomerSearch('');
                                            setRedeemedPoints(0);
                                        }}
                                        className="font-medium text-rose-600"
                                    >
                                        Hapus
                                    </button>
                                </div>
                                {Number(selectedCustomer.points || 0) > 0 && cart.length > 0 && (
                                    <div className="flex items-center justify-between gap-2">
                                        <label className="text-slate-600">Tukar Poin (1 = Rp1)</label>
                                        <div className="flex items-center gap-1">
                                            <input
                                                type="number"
                                                min="0"
                                                max={maxRedeemablePoints}
                                                value={validRedeemedPoints}
                                                onChange={(event) => {
                                                    const val = Math.max(0, Number(event.target.value) || 0);
                                                    setRedeemedPoints(Math.min(val, maxRedeemablePoints));
                                                }}
                                                className="w-24 rounded-md border border-slate-300 px-2 py-1 text-right text-xs"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setRedeemedPoints(maxRedeemablePoints)}
                                                className="rounded-md bg-indigo-50 px-2 py-1 text-[11px] font-medium text-indigo-600 hover:bg-indigo-100"
                                            >
                                                Maks
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                    {cart.length === 0 ? (
                        <div className="flex h-48 flex-col items-center justify-center text-center">
                            <p className="text-sm font-medium text-slate-700">
                                Keranjang masih kosong
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                                Klik produk di sebelah kiri untuk menambahkan ke pesanan.
                            </p>
                        </div>
                    ) : (
                        <ul className="divide-y divide-slate-100">
                            {cart.map((item) => (
                                <li
                                    key={item.id}
                                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-slate-900">
                                            {item.name}
                                        </p>
                                        <p className="text-xs text-slate-500">
                                            {formatRupiah(item.price)}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => updateQty(item.id, -1)}
                                            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                                        >
                                            −
                                        </button>
                                        <span className="w-5 text-center text-sm font-medium text-slate-900">
                                            {item.qty}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => updateQty(item.id, 1)}
                                            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                                        >
                                            +
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="border-t border-slate-200 p-5">
                    <div className="mb-3 space-y-1 text-xs text-slate-600">
                        {validRedeemedPoints > 0 && (
                            <div className="flex items-center justify-between text-emerald-600">
                                <span>Potongan Poin ({validRedeemedPoints} poin)</span>
                                <span>− {formatRupiah(validRedeemedPoints)}</span>
                            </div>
                        )}
                        {selectedCustomer && (
                            <div className="flex items-center justify-between text-indigo-600">
                                <span>Poin yang didapat</span>
                                <span>+{pointsEarned} poin</span>
                            </div>
                        )}
                    </div>
                    <div className="mb-4 flex items-center justify-between text-sm">
                        <span className="text-slate-600">Total (termasuk pajak {taxRate}%)</span>
                        <span className="text-lg font-semibold text-slate-900">
                            {formatRupiah(total)}
                        </span>
                    </div>
                    <button
                        type="button"
                        disabled={cart.length === 0}
                        onClick={openOnlineCheckout}
                        className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Checkout
                    </button>
                </div>
            </div>
        </div>
    );
}
