import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    AlertTriangleIcon,
    CashRegisterIcon,
    ChartBarIcon,
    PackageIcon,
    ReceiptIcon,
    ShoppingBagIcon,
    TrendUpIcon,
    UserShieldIcon,
    WalletIcon,
} from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

function formatRupiah(value) {
    return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
}

function formatRupiahShort(value) {
    if (value >= 1000000) {
        return `${(value / 1000000).toFixed(1).replace('.0', '')} jt`;
    }
    if (value >= 1000) {
        return `${(value / 1000).toFixed(1).replace('.0', '')} rb`;
    }
    return String(value);
}

function formatMethod(method) {
    const labels = {
        cash: 'Tunai',
        qris: 'QRIS',
        transfer: 'Transfer',
        debit: 'Debit',
        midtrans: 'Midtrans',
    };
    return labels[method] || method;
}

function formatStatus(status) {
    if (status === 'paid' || status === 'completed') return 'Selesai';
    if (status === 'cancelled') return 'Dibatalkan';
    if (status === 'expired') return 'Kedaluwarsa';
    if (status === 'failed') return 'Gagal';
    return 'Pending';
}

export default function DashboardPage() {
    const { user } = useAuth();
    const isAdmin = user?.role === 'admin';
    const canManage = ['admin', 'owner', 'manager'].includes(user?.role);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [dashboard, setDashboard] = useState(null);

    useEffect(() => {
        let active = true;

        async function loadDashboard() {
            setLoading(true);
            setError('');
            try {
                const response = await api.get('/dashboard');
                if (active) setDashboard(response.data);
            } catch (requestError) {
                if (active) {
                    setError(requestError.response?.data?.message || 'Gagal memuat data dashboard.');
                }
            } finally {
                if (active) setLoading(false);
            }
        }

        loadDashboard();
        return () => {
            active = false;
        };
    }, []);

    const summary = dashboard?.summary || {
        today_sales: 0,
        today_transactions: 0,
        today_items_sold: 0,
        average_order: 0,
    };
    const weeklySales = dashboard?.weekly_sales || [];
    const paymentMethods = dashboard?.payment_methods || [];
    const recentTransactions = dashboard?.recent_transactions || [];
    const lowStockItems = dashboard?.low_stock_items || [];
    const maxSale = Math.max(1, ...weeklySales.map((entry) => Number(entry.total)));
    const weeklyTotal = weeklySales.reduce((sum, entry) => sum + Number(entry.total), 0);

    const kpiCards = [
        {
            label: 'Penjualan Hari Ini',
            value: formatRupiah(summary.today_sales),
            hint: 'berdasarkan transaksi selesai',
            icon: WalletIcon,
            iconBg: 'bg-indigo-50 text-indigo-600',
        },
        {
            label: 'Transaksi Hari Ini',
            value: String(summary.today_transactions),
            hint: 'struk selesai',
            icon: ReceiptIcon,
            iconBg: 'bg-emerald-50 text-emerald-600',
        },
        {
            label: 'Item Terjual',
            value: String(summary.today_items_sold),
            hint: 'unit produk',
            icon: ShoppingBagIcon,
            iconBg: 'bg-sky-50 text-sky-600',
        },
        {
            label: 'Rata-rata Order',
            value: formatRupiah(summary.average_order),
            hint: 'per transaksi',
            icon: TrendUpIcon,
            iconBg: 'bg-amber-50 text-amber-600',
        },
    ];

    const quickActions = [
        { to: '/pos', label: 'Transaksi Baru', description: 'Buka layar kasir', icon: CashRegisterIcon, visible: !isAdmin },
        { to: '/products', label: 'Kelola Produk', description: 'Harga & stok barang', icon: PackageIcon, visible: ['owner', 'manager'].includes(user?.role) },
        { to: '/reports', label: 'Lihat Laporan', description: 'Ringkasan omzet', icon: ChartBarIcon, visible: ['owner', 'manager'].includes(user?.role) },
        { to: '/users', label: 'Kelola Pengguna', description: 'Akun admin & kasir', icon: UserShieldIcon, visible: canManage },
    ].filter((action) => action.visible);

    if (loading) {
        return (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Memuat dashboard...
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {error}
                </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-900">
                <p>
                    <span className="font-semibold">Selamat datang, {user?.name}.</span>{' '}
                    Data dashboard diambil langsung dari database.
                </p>
                <span className="inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200">
                    Data Aktif
                </span>
            </div>

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {kpiCards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <p className="text-xs font-medium text-slate-500">{card.label}</p>
                                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{card.value}</p>
                                </div>
                                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${card.iconBg}`}>
                                    <Icon className="h-5 w-5" />
                                </div>
                            </div>
                            <p className="mt-3 text-xs text-slate-500">{card.hint}</p>
                        </div>
                    );
                })}
            </section>

            <section className="grid gap-6 lg:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-sm font-semibold text-slate-900">Penjualan 7 Hari Terakhir</h2>
                            <p className="text-xs text-slate-500">Total minggu ini: {formatRupiah(weeklyTotal)}</p>
                        </div>
                        {isAdmin && <Link to="/reports" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">Lihat detail →</Link>}
                    </div>

                    <div className="mt-6 flex h-56 items-end justify-between gap-3 sm:gap-5">
                        {weeklySales.map((entry) => {
                            const heightPercent = Math.round((Number(entry.total) / maxSale) * 100);
                            return (
                                <div key={entry.date} className="group flex h-full flex-1 flex-col items-center justify-end gap-2">
                                    <span className="text-[11px] font-medium text-slate-500 opacity-0 transition group-hover:opacity-100">
                                        {formatRupiahShort(entry.total)}
                                    </span>
                                    <div className="flex w-full max-w-12 flex-1 items-end">
                                        <div
                                            style={{ height: `${heightPercent}%` }}
                                            className="w-full rounded-t-lg bg-indigo-500 transition group-hover:bg-indigo-600"
                                            title={`${entry.day}: ${formatRupiah(entry.total)}`}
                                        />
                                    </div>
                                    <span className="text-xs font-medium text-slate-600">{entry.day}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="flex flex-col gap-6">
                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                        <h2 className="text-sm font-semibold text-slate-900">Metode Pembayaran</h2>
                        <p className="text-xs text-slate-500">Distribusi transaksi hari ini</p>
                        <div className="mt-5 space-y-4">
                            {paymentMethods.length === 0 ? (
                                <p className="text-xs text-slate-500">Belum ada pembayaran hari ini.</p>
                            ) : paymentMethods.map((method, index) => (
                                <div key={method.method}>
                                    <div className="mb-1.5 flex items-center justify-between text-xs">
                                        <span className="font-medium text-slate-700">{formatMethod(method.method)}</span>
                                        <span className="text-slate-500">{formatRupiah(method.amount)} ({method.percent}%)</span>
                                    </div>
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                        <div
                                            className={`h-full rounded-full ${index % 3 === 0 ? 'bg-indigo-600' : index % 3 === 1 ? 'bg-emerald-500' : 'bg-sky-500'}`}
                                            style={{ width: `${method.percent}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                        <h2 className="text-sm font-semibold text-slate-900">Pintasan Cepat</h2>
                        <div className="mt-3 grid grid-cols-2 gap-2.5">
                            {quickActions.map((action) => {
                                const Icon = action.icon;
                                return (
                                    <Link key={action.to} to={action.to} className="flex flex-col items-start rounded-lg border border-slate-200 p-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40">
                                        <Icon className="h-4 w-4 text-indigo-600" />
                                        <span className="mt-2 text-xs font-semibold text-slate-900">{action.label}</span>
                                        <span className="text-[11px] text-slate-500">{action.description}</span>
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-3">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-2">
                    <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                        <div>
                            <h2 className="text-sm font-semibold text-slate-900">Transaksi Terbaru</h2>
                            <p className="text-xs text-slate-500">5 transaksi terakhir</p>
                        </div>
                        <Link to="/transactions" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">Semua transaksi →</Link>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[540px] text-left text-sm">
                            <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                                <tr>
                                    <th className="px-5 py-3">No. Struk</th>
                                    <th className="px-5 py-3">Waktu</th>
                                    <th className="px-5 py-3">Kasir</th>
                                    <th className="px-5 py-3">Metode</th>
                                    <th className="px-5 py-3 text-right">Total</th>
                                    <th className="px-5 py-3 text-right">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {recentTransactions.length === 0 ? (
                                    <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-500">Belum ada transaksi.</td></tr>
                                ) : recentTransactions.map((tx) => {
                                    const status = formatStatus(tx.status);
                                    return (
                                        <tr key={tx.id} className="hover:bg-slate-50/70">
                                            <td className="px-5 py-3 font-medium text-slate-900">{tx.invoice_number}</td>
                                            <td className="px-5 py-3 text-slate-600">
                                                {tx.created_at ? new Date(tx.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-'}
                                            </td>
                                            <td className="px-5 py-3 text-slate-600">{tx.user?.name || '-'}</td>
                                            <td className="px-5 py-3 text-slate-600">{formatMethod(tx.payment_method)}</td>
                                            <td className="px-5 py-3 text-right font-medium text-slate-900">{formatRupiah(tx.total)}</td>
                                            <td className="px-5 py-3 text-right">
                                                <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                                                    status === 'Selesai' ? 'bg-emerald-50 text-emerald-700' : status === 'Pending' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'
                                                }`}>
                                                    {status}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
                    <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                        <div className="flex items-center gap-2">
                            <AlertTriangleIcon className="h-4 w-4 text-amber-500" />
                            <h2 className="text-sm font-semibold text-slate-900">Stok Menipis</h2>
                        </div>
                        {['owner', 'manager'].includes(user?.role) && <Link to="/inventory" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">Atur stok →</Link>}
                    </div>
                    <ul className="divide-y divide-slate-100">
                        {lowStockItems.length === 0 ? (
                            <li className="px-5 py-8 text-center text-xs text-slate-500">Tidak ada stok menipis.</li>
                        ) : lowStockItems.map((item) => (
                            <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
                                    <p className="text-xs text-slate-500">
                                        {item.branch_name ? `${item.branch_name} · ` : ''}SKU: {item.sku} · Min. {item.min_stock}
                                    </p>
                                </div>
                                <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                                    Sisa {item.stock}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
        </div>
    );
}
