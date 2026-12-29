import {
    BoxesIcon,
    BusinessIcon,
    BuildingOfficeIcon,
    CashRegisterIcon,
    ChartBarIcon,
    DashboardIcon,
    PackageIcon,
    ConciergeBellIcon,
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
                roles: ['admin', 'owner', 'manager', 'staff'],
            },
            {
                id: 'pos',
                path: '/pos',
                label: 'Kasir (POS)',
                subtitle: 'Layar transaksi untuk memilih produk dan memproses pembayaran.',
                icon: CashRegisterIcon,
                roles: ['owner', 'manager', 'staff'],
            },
            {
                id: 'servicesbookings',
                path: '/servicesbookings',
                label: 'Pemesanan Layanan',
                subtitle: 'Kelola pemesanan layanan yang dilakukan oleh pelanggan.',
                icon: ConciergeBellIcon,
                roles: ['owner', 'manager', 'staff'],
            },
            {
                id: 'transactions',
                path: '/transactions',
                label: 'Transaksi',
                subtitle: 'Riwayat struk, detail pesanan, dan status pembayaran.',
                icon: ReceiptIcon,
                roles: ['owner', 'manager', 'staff'],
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
                roles: ['owner', 'manager'],
            },
            {
                id: 'services',
                path: '/services',
                label: 'Layanan',
                subtitle: 'Kelola daftar layanan yang ditawarkan.',
                icon: ConciergeBellIcon,
                roles: ['owner', 'manager'],
            },
            {
                id: 'categories',
                path: '/categories',
                label: 'Kategori',
                subtitle: 'Kelompokkan produk agar mudah dicari saat transaksi kasir.',
                icon: TagIcon,
                roles: ['owner', 'manager'],
            },
            {
                id: 'inventory',
                path: '/inventory',
                label: 'Stok & Inventaris',
                subtitle: 'Pantau stok menipis, barang masuk, dan penyesuaian stok.',
                icon: BoxesIcon,
                roles: ['owner', 'manager'],
            },
            {
                id: 'customers',
                path: '/customers',
                label: 'Pelanggan',
                subtitle: 'Data pelanggan setia dan riwayat pembelian.',
                icon: UsersIcon,
                roles: ['owner', 'manager'],
            },
            // {
            //     id: 'vouchers',
            //     path: '/vouchers',
            //     label: 'Voucher',
            //     subtitle: 'Kelola voucher yang akan dijual kepada pelanggan.',
            //     icon: TagIcon,
            //     roles: ['owner', 'manager'],
            // },
        ],
    },
    {
        label: 'Administrasi',
        items: [
            {
                id: 'businesses',
                path: '/businesses',
                label: 'Bisnis',
                subtitle: 'Kelola bisnis yang menggunakan aplikasi POS.',
                icon: BusinessIcon,
                roles: ['admin'],
            },
            {
                id: 'branches',
                path: '/branches',
                label: 'Cabang',
                subtitle: 'Kelola cabang bisnis yang menggunakan aplikasi POS.',
                icon: BuildingOfficeIcon,
                roles: ['admin', 'owner'],
            },
            {
                id: 'reports',
                path: '/reports',
                label: 'Laporan',
                subtitle: 'Analisis omzet harian, bulanan, dan metode pembayaran.',
                icon: ChartBarIcon,
                roles: ['owner', 'manager'],
            },
            {
                id: 'users',
                path: '/users',
                label: 'Pengguna',
                subtitle: 'Kelola akun admin dan kasir yang dapat mengakses aplikasi.',
                icon: UserShieldIcon,
                roles: ['admin', 'owner', 'manager'],
            },
            {
                id: 'settings',
                path: '/settings',
                label: 'Pengaturan',
                subtitle: 'Profil toko, pajak/PPN, dan format struk pembayaran.',
                icon: SettingsIcon,
                roles: ['owner', 'manager', 'staff'],
            },
        ],
    },
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

export function getVisibleNavGroups(role) {
    const userRole = role || 'staff';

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
