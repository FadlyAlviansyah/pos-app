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

export const CATALOG_TABS = [
    {
        id: 'products',
        path: '/product',
        label: 'Produk',
        subtitle: 'Kelola daftar produk, SKU/barcode, harga jual, dan ketersediaan.',
        icon: PackageIcon,
        roles: ['owner', 'manager'],
    },
    {
        id: 'categories',
        path: '/category',
        label: 'Kategori',
        subtitle: 'Kelompokkan produk agar mudah dicari saat transaksi kasir.',
        icon: TagIcon,
        roles: ['owner', 'manager'],
    },
    {
        id: 'services',
        path: '/service',
        label: 'Layanan',
        subtitle: 'Kelola daftar layanan yang ditawarkan.',
        icon: ConciergeBellIcon,
        roles: ['owner', 'manager'],
    },
    {
        id: 'inventory',
        path: '/stock',
        label: 'Stok',
        subtitle: 'Pantau stok menipis, barang masuk, dan penyesuaian stok.',
        icon: BoxesIcon,
        roles: ['owner', 'manager'],
    },
];

export const SETTINGS_TABS = [
    {
        id: 'settings',
        path: '/setting',
        label: 'Umum',
        subtitle: 'Profil toko, pajak/PPN, dan format struk pembayaran.',
        icon: SettingsIcon,
        roles: ['owner', 'manager', 'staff'],
    },
    {
        id: 'businesses',
        path: '/business',
        label: 'Bisnis',
        subtitle: 'Kelola bisnis yang menggunakan aplikasi POS.',
        icon: BusinessIcon,
        roles: ['admin'],
    },
    {
        id: 'branches',
        path: '/branch',
        label: 'Cabang',
        subtitle: 'Kelola cabang bisnis yang menggunakan aplikasi POS.',
        icon: BuildingOfficeIcon,
        roles: ['admin', 'owner'],
    },
    {
        id: 'users',
        path: '/employee',
        label: 'Karyawan',
        icon: UserShieldIcon,
        roles: ['admin', 'owner', 'manager'],
    },
];

export const PRIMARY_NAV_ITEMS = [
    {
        id: 'dashboard',
        path: '/dashboard',
        label: 'Dashboard',
        icon: DashboardIcon,
        roles: ['admin', 'owner', 'manager', 'staff'],
    },
    {
        id: 'pos',
        path: '/pos',
        label: 'Kasir',
        icon: CashRegisterIcon,
        roles: ['owner', 'manager', 'staff'],
    },
    {
        id: 'servicesbookings',
        path: '/services-booking',
        label: 'Booking',
        icon: ConciergeBellIcon,
        roles: ['owner', 'manager', 'staff'],
    },
    {
        id: 'transactions',
        path: '/transaction',
        label: 'Transaksi',
        icon: ReceiptIcon,
        roles: ['owner', 'manager', 'staff'],
    },
    {
        id: 'catalog',
        path: '/product',
        label: 'Katalog',
        icon: PackageIcon,
        roles: ['owner', 'manager'],
        matchPaths: CATALOG_TABS.map((tab) => tab.path),
    },
    {
        id: 'customers',
        path: '/customer',
        label: 'Pelanggan',
        icon: UsersIcon,
        roles: ['owner', 'manager'],
    },
    // {
    //     id: 'reports',
    //     path: '/report',
    //     label: 'Laporan',
    //     icon: ChartBarIcon,
    //     roles: ['owner', 'manager'],
    // },
    {
        id: 'settings-group',
        path: '/setting',
        label: 'Pengaturan',
        icon: SettingsIcon,
        roles: ['admin', 'owner', 'manager', 'staff'],
        matchPaths: SETTINGS_TABS.map((tab) => tab.path),
    },
];

export const ALL_NAV_ITEMS = [
    ...PRIMARY_NAV_ITEMS.filter((item) => !item.matchPaths),
    ...CATALOG_TABS,
    ...SETTINGS_TABS,
];

export function getVisibleNavItems(role) {
    const userRole = role || 'staff';
    return PRIMARY_NAV_ITEMS
        .filter((item) => item.roles.includes(userRole))
        .map((item) => {
            if (item.id === 'settings-group' && userRole === 'admin') {
                return { ...item, path: '/businesses' };
            }
            return item;
        });
}

export function getNavItemByPath(pathname) {
    return (
        ALL_NAV_ITEMS.find((item) => item.path === pathname) ||
        PRIMARY_NAV_ITEMS[0]
    );
}
