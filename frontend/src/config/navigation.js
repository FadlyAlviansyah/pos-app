import {
    BoxesIcon,
    CashRegisterIcon,
    ChartBarIcon,
    DashboardIcon,
    PackageIcon,
    ReceiptIcon,
    SettingsIcon,
    TagIcon,
    UserShieldIcon,
    UsersIcon,
} from '../components/Icons';

export const NAV_GROUPS = [
    {
        label: 'Operasional',
        items: [
            {
                id: 'dashboard',
                path: '/dashboard',
                label: 'Dashboard',
                subtitle: 'Ringkasan performa penjualan & aktivitas toko hari ini.',
                icon: DashboardIcon,
                roles: ['admin', 'cashier'],
            },
            {
                id: 'pos',
                path: '/pos',
                label: 'Kasir (POS)',
                subtitle: 'Layar transaksi untuk memilih produk dan memproses pembayaran.',
                icon: CashRegisterIcon,
                roles: ['admin', 'cashier'],
            },
            {
                id: 'transactions',
                path: '/transactions',
                label: 'Transaksi',
                subtitle: 'Riwayat struk, detail pesanan, dan status pembayaran.',
                icon: ReceiptIcon,
                roles: ['admin', 'cashier'],
            },
        ],
    },
    {
        label: 'Manajemen',
        items: [
            {
                id: 'products',
                path: '/products',
                label: 'Produk',
                subtitle: 'Kelola daftar produk, SKU/barcode, harga jual, dan ketersediaan.',
                icon: PackageIcon,
                roles: ['admin'],
            },
            {
                id: 'categories',
                path: '/categories',
                label: 'Kategori',
                subtitle: 'Kelompokkan produk agar mudah dicari saat transaksi kasir.',
                icon: TagIcon,
                roles: ['admin'],
            },
            {
                id: 'inventory',
                path: '/inventory',
                label: 'Stok & Inventaris',
                subtitle: 'Pantau stok menipis, barang masuk, dan penyesuaian stok.',
                icon: BoxesIcon,
                roles: ['admin'],
            },
            {
                id: 'customers',
                path: '/customers',
                label: 'Pelanggan',
                subtitle: 'Data pelanggan setia dan riwayat pembelian.',
                icon: UsersIcon,
                roles: ['admin'],
            },
        ],
    },
    {
        label: 'Administrasi',
        items: [
            {
                id: 'reports',
                path: '/reports',
                label: 'Laporan',
                subtitle: 'Analisis omzet harian, bulanan, dan metode pembayaran.',
                icon: ChartBarIcon,
                roles: ['admin'],
            },
            {
                id: 'users',
                path: '/users',
                label: 'Pengguna',
                subtitle: 'Kelola akun admin dan kasir yang dapat mengakses aplikasi.',
                icon: UserShieldIcon,
                roles: ['admin'],
            },
            {
                id: 'settings',
                path: '/settings',
                label: 'Pengaturan',
                subtitle: 'Profil toko, pajak/PPN, dan format struk pembayaran.',
                icon: SettingsIcon,
                roles: ['admin'],
            },
        ],
    },
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

export function getVisibleNavGroups(role) {
    const userRole = role || 'cashier';

    return NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => item.roles.includes(userRole)),
    })).filter((group) => group.items.length > 0);
}

export function getNavItemByPath(pathname) {
    return (
        ALL_NAV_ITEMS.find((item) => item.path === pathname) ||
        ALL_NAV_ITEMS[0]
    );
}
