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

const KPI_CARDS = [
    {
        label: 'Penjualan Hari Ini',
        value: 'Rp 4.850.000',
        change: '+12,4%',
        hint: 'dibanding kemarin',
        icon: WalletIcon,
        iconBg: 'bg-indigo-50 text-indigo-600',
    },
    {
        label: 'Transaksi Hari Ini',
        value: '64',
        change: '+8',
        hint: 'struk selesai',
        icon: ReceiptIcon,
        iconBg: 'bg-emerald-50 text-emerald-600',
    },
    {
        label: 'Item Terjual',
        value: '182',
        change: '+15,2%',
        hint: 'unit produk',
        icon: ShoppingBagIcon,
        iconBg: 'bg-sky-50 text-sky-600',
    },
    {
        label: 'Rata-rata Order',
        value: 'Rp 75.781',
        change: '+4,1%',
        hint: 'per transaksi',
        icon: TrendUpIcon,
        iconBg: 'bg-amber-50 text-amber-600',
    },
];

const WEEKLY_SALES = [
    { day: 'Sen', total: 3200000 },
    { day: 'Sel', total: 2850000 },
    { day: 'Rab', total: 3900000 },
    { day: 'Kam', total: 3650000 },
    { day: 'Jum', total: 5100000 },
    { day: 'Sab', total: 5750000 },
    { day: 'Min', total: 4850000 },
];

const PAYMENT_METHODS = [
    { name: 'QRIS', percent: 48, amount: 'Rp 2.328.000', color: 'bg-indigo-600' },
    { name: 'Tunai', percent: 34, amount: 'Rp 1.649.000', color: 'bg-emerald-500' },
    { name: 'Transfer / Debit', percent: 18, amount: 'Rp 873.000', color: 'bg-sky-500' },
];

const RECENT_TRANSACTIONS = [
    {
        invoice: 'INV-20261219-064',
        time: '13:42',
        cashier: 'Admin',
        method: 'QRIS',
        total: 'Rp 125.000',
        status: 'Selesai',
    },
    {
        invoice: 'INV-20261219-063',
        time: '13:28',
        cashier: 'Kasir 1',
        method: 'Tunai',
        total: 'Rp 68.000',
        status: 'Selesai',
    },
    {
        invoice: 'INV-20261219-062',
        time: '13:15',
        cashier: 'Kasir 1',
        method: 'Debit',
        total: 'Rp 245.000',
        status: 'Selesai',
    },
    {
        invoice: 'INV-20261219-061',
        time: '12:54',
        cashier: 'Admin',
        method: 'QRIS',
        total: 'Rp 52.000',
        status: 'Selesai',
    },
    {
        invoice: 'INV-20261219-060',
        time: '12:30',
        cashier: 'Kasir 1',
        method: 'Tunai',
        total: 'Rp 90.000',
        status: 'Dibatalkan',
    },
];

const LOW_STOCK_ITEMS = [
    { name: 'Kopi Arabika 250g', sku: 'KOP-001', stock: 3, minStock: 10 },
    { name: 'Susu Oat Barista 1L', sku: 'SUS-014', stock: 4, minStock: 12 },
    { name: 'Cup Dingin 16oz (Pack)', sku: 'KMS-008', stock: 2, minStock: 8 },
    { name: 'Sirup Karamel 750ml', sku: 'SRP-003', stock: 5, minStock: 10 },
];

function formatRupiahShort(amount) {
    return `${(amount / 1000000).toFixed(1).replace('.', ',')} jt`;
}

export default function DashboardPage() {
    const { user } = useAuth();
    const isAdmin = user?.role === 'admin';
    const maxSale = Math.max(...WEEKLY_SALES.map((entry) => entry.total));

    const quickActions = [
        {
            to: '/pos',
            label: 'Transaksi Baru',
            description: 'Buka layar kasir',
            icon: CashRegisterIcon,
            visible: true,
        },
        {
            to: '/products',
            label: 'Kelola Produk',
            description: 'Harga & stok barang',
            icon: PackageIcon,
            visible: isAdmin,
        },
        {
            to: '/reports',
            label: 'Lihat Laporan',
            description: 'Ringkasan omzet',
            icon: ChartBarIcon,
            visible: isAdmin,
        },
        {
            to: '/users',
            label: 'Kelola Pengguna',
            description: 'Akun admin & kasir',
            icon: UserShieldIcon,
            visible: isAdmin,
        },
    ].filter((action) => action.visible);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-900">
                <p>
                    <span className="font-semibold">
                        Selamat datang, {user?.name}.
                    </span>{' '}
                    Angka pada dashboard ini masih menggunakan data contoh dan siap dihubungkan ke endpoint Laravel API.
                </p>
                <span className="inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200">
                    Pratinjau UI
                </span>
            </div>

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {KPI_CARDS.map((card) => {
                    const Icon = card.icon;

                    return (
                        <div
                            key={card.label}
                            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <p className="text-xs font-medium text-slate-500">
                                        {card.label}
                                    </p>
                                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
                                        {card.value}
                                    </p>
                                </div>
                                <div
                                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${card.iconBg}`}
                                >
                                    <Icon className="h-5 w-5" />
                                </div>
                            </div>
                            <div className="mt-3 flex items-center gap-1.5 text-xs">
                                <span className="font-medium text-emerald-600">
                                    {card.change}
                                </span>
                                <span className="text-slate-500">
                                    {card.hint}
                                </span>
                            </div>
                        </div>
                    );
                })}
            </section>

            <section className="grid gap-6 lg:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-sm font-semibold text-slate-900">
                                Penjualan 7 Hari Terakhir
                            </h2>
                            <p className="text-xs text-slate-500">
                                Total minggu ini: Rp 29.300.000
                            </p>
                        </div>
                        {isAdmin && (
                            <Link
                                to="/reports"
                                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                            >
                                Lihat detail →
                            </Link>
                        )}
                    </div>

                    <div className="mt-6 flex h-56 items-end justify-between gap-3 sm:gap-5">
                        {WEEKLY_SALES.map((entry) => {
                            const heightPercent = Math.round(
                                (entry.total / maxSale) * 100,
                            );

                            return (
                                <div
                                    key={entry.day}
                                    className="group flex h-full flex-1 flex-col items-center justify-end gap-2"
                                >
                                    <span className="text-[11px] font-medium text-slate-500 opacity-0 transition group-hover:opacity-100">
                                        {formatRupiahShort(entry.total)}
                                    </span>
                                    <div className="flex w-full max-w-12 flex-1 items-end">
                                        <div
                                            style={{ height: `${heightPercent}%` }}
                                            className="w-full rounded-t-lg bg-indigo-500 transition group-hover:bg-indigo-600"
                                            title={`${entry.day}: Rp ${entry.total.toLocaleString('id-ID')}`}
                                        />
                                    </div>
                                    <span className="text-xs font-medium text-slate-600">
                                        {entry.day}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="flex flex-col gap-6">
                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                        <h2 className="text-sm font-semibold text-slate-900">
                            Metode Pembayaran
                        </h2>
                        <p className="text-xs text-slate-500">
                            Distribusi transaksi hari ini
                        </p>

                        <div className="mt-5 space-y-4">
                            {PAYMENT_METHODS.map((method) => (
                                <div key={method.name}>
                                    <div className="mb-1.5 flex items-center justify-between text-xs">
                                        <span className="font-medium text-slate-700">
                                            {method.name}
                                        </span>
                                        <span className="text-slate-500">
                                            {method.amount} ({method.percent}%)
                                        </span>
                                    </div>
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                        <div
                                            className={`h-full rounded-full ${method.color}`}
                                            style={{ width: `${method.percent}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                        <h2 className="text-sm font-semibold text-slate-900">
                            Pintasan Cepat
                        </h2>
                        <div className="mt-3 grid grid-cols-2 gap-2.5">
                            {quickActions.map((action) => {
                                const Icon = action.icon;

                                return (
                                    <Link
                                        key={action.to}
                                        to={action.to}
                                        className="flex flex-col items-start rounded-lg border border-slate-200 p-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40"
                                    >
                                        <Icon className="h-4 w-4 text-indigo-600" />
                                        <span className="mt-2 text-xs font-semibold text-slate-900">
                                            {action.label}
                                        </span>
                                        <span className="text-[11px] text-slate-500">
                                            {action.description}
                                        </span>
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
                            <h2 className="text-sm font-semibold text-slate-900">
                                Transaksi Terbaru
                            </h2>
                            <p className="text-xs text-slate-500">
                                5 transaksi terakhir hari ini
                            </p>
                        </div>
                        <Link
                            to="/transactions"
                            className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                        >
                            Semua transaksi →
                        </Link>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[540px] text-left text-sm">
                            <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                                <tr>
                                    <th className="px-5 py-3">No. Struk</th>
                                    <th className="px-5 py-3">Waktu</th>
                                    <th className="px-5 py-3">Kasir</th>
                                    <th className="px-5 py-3">Metode</th>
                                    <th className="px-5 py-3 text-right">
                                        Total
                                    </th>
                                    <th className="px-5 py-3 text-right">
                                        Status
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {RECENT_TRANSACTIONS.map((tx) => (
                                    <tr
                                        key={tx.invoice}
                                        className="hover:bg-slate-50/70"
                                    >
                                        <td className="px-5 py-3 font-medium text-slate-900">
                                            {tx.invoice}
                                        </td>
                                        <td className="px-5 py-3 text-slate-600">
                                            {tx.time}
                                        </td>
                                        <td className="px-5 py-3 text-slate-600">
                                            {tx.cashier}
                                        </td>
                                        <td className="px-5 py-3 text-slate-600">
                                            {tx.method}
                                        </td>
                                        <td className="px-5 py-3 text-right font-medium text-slate-900">
                                            {tx.total}
                                        </td>
                                        <td className="px-5 py-3 text-right">
                                            <span
                                                className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                                                    tx.status === 'Selesai'
                                                        ? 'bg-emerald-50 text-emerald-700'
                                                        : 'bg-rose-50 text-rose-700'
                                                }`}
                                            >
                                                {tx.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
                    <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                        <div className="flex items-center gap-2">
                            <AlertTriangleIcon className="h-4 w-4 text-amber-500" />
                            <h2 className="text-sm font-semibold text-slate-900">
                                Stok Menipis
                            </h2>
                        </div>
                        {isAdmin && (
                            <Link
                                to="/inventory"
                                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                            >
                                Atur stok →
                            </Link>
                        )}
                    </div>

                    <ul className="divide-y divide-slate-100">
                        {LOW_STOCK_ITEMS.map((item) => (
                            <li
                                key={item.sku}
                                className="flex items-center justify-between gap-3 px-5 py-3.5"
                            >
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-medium text-slate-900">
                                        {item.name}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        SKU: {item.sku} · Min. {item.minStock}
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
