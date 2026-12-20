import { PlusIcon, SearchIcon } from '../components/Icons';

const SECTION_CONFIG = {
    transactions: {
        actionLabel: 'Ekspor Riwayat',
        searchPlaceholder: 'Cari nomor struk atau nama kasir...',
        columns: ['No. Struk', 'Tanggal', 'Kasir', 'Metode', 'Total', 'Status'],
        emptyTitle: 'Belum ada transaksi dari API',
        emptyHint: 'Daftar riwayat transaksi akan tampil di sini setelah endpoint /api/transactions dihubungkan.',
    },
    products: {
        actionLabel: 'Tambah Produk',
        searchPlaceholder: 'Cari nama produk atau barcode/SKU...',
        columns: ['SKU', 'Nama Produk', 'Kategori', 'Harga', 'Stok', 'Status'],
        emptyTitle: 'Belum ada data produk',
        emptyHint: 'Kelola produk, harga jual, dan ketersediaan setelah endpoint /api/products siap.',
    },
    categories: {
        actionLabel: 'Tambah Kategori',
        searchPlaceholder: 'Cari nama kategori...',
        columns: ['Nama Kategori', 'Slug', 'Jumlah Produk', 'Aksi'],
        emptyTitle: 'Belum ada data kategori',
        emptyHint: 'Kelompokkan produk Anda berdasarkan kategori seperti Minuman, Makanan, atau Snack.',
    },
    inventory: {
        actionLabel: 'Catat Stok Masuk',
        searchPlaceholder: 'Cari produk atau SKU...',
        columns: ['SKU', 'Produk', 'Stok Saat Ini', 'Minimum', 'Update Terakhir'],
        emptyTitle: 'Pemantauan stok siap digunakan',
        emptyHint: 'Riwayat stok masuk/keluar dan peringatan stok menipis akan terintegrasi di sini.',
    },
    customers: {
        actionLabel: 'Tambah Pelanggan',
        searchPlaceholder: 'Cari nama, email, atau no. HP pelanggan...',
        columns: ['Nama', 'No. Telepon', 'Total Transaksi', 'Total Belanja'],
        emptyTitle: 'Belum ada data pelanggan',
        emptyHint: 'Simpan data pelanggan untuk riwayat pembelian dan program loyalitas.',
    },
    reports: {
        actionLabel: 'Unduh Laporan',
        searchPlaceholder: 'Filter berdasarkan periode atau kasir...',
        columns: ['Periode', 'Jumlah Transaksi', 'Omzet Kotor', 'Diskon', 'Omzet Bersih'],
        emptyTitle: 'Laporan penjualan siap dihubungkan',
        emptyHint: 'Ringkasan harian, bulanan, dan performa produk terlaris akan tampil di sini.',
    },
    users: {
        actionLabel: 'Tambah Pengguna',
        searchPlaceholder: 'Cari nama atau email pengguna...',
        columns: ['Nama', 'Email', 'Role', 'Status', 'Aksi'],
        emptyTitle: 'Manajemen akun Admin & Kasir',
        emptyHint: 'Sesuai aturan aplikasi, akun kasir/admin baru hanya dibuat dari halaman ini oleh Admin.',
    },
    settings: {
        actionLabel: 'Simpan Pengaturan',
        searchPlaceholder: null,
        columns: [],
        emptyTitle: 'Pengaturan Toko & Struk',
        emptyHint: 'Konfigurasi nama toko, alamat, nomor telepon, tarif pajak/PPN, dan footer struk cetak.',
    },
};

export default function ModuleSectionPage({ pageId, title, subtitle, icon: Icon }) {
    const config = SECTION_CONFIG[pageId];

    if (!config) {
        return null;
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <Icon className="h-5 w-5" />
                    </div>
                    <div>
                        <h2 className="text-base font-semibold text-slate-900">
                            {title}
                        </h2>
                        <p className="text-sm text-slate-500">{subtitle}</p>
                    </div>
                </div>

                <button
                    type="button"
                    disabled
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white opacity-60 cursor-not-allowed"
                    title="Hubungkan endpoint API untuk mengaktifkan aksi ini"
                >
                    <PlusIcon className="h-4 w-4" />
                    {config.actionLabel}
                </button>
            </div>

            {pageId === 'settings' ? (
                <div className="grid gap-6 md:grid-cols-2">
                    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                        <h3 className="text-sm font-semibold text-slate-900">
                            Informasi Toko
                        </h3>
                        <div className="space-y-3">
                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-600">
                                    Nama Toko
                                </label>
                                <input
                                    type="text"
                                    disabled
                                    placeholder="POS App Store"
                                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-600">
                                    Alamat
                                </label>
                                <textarea
                                    rows={3}
                                    disabled
                                    placeholder="Alamat lengkap outlet..."
                                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                        <h3 className="text-sm font-semibold text-slate-900">
                            Pajak & Format Struk
                        </h3>
                        <div className="space-y-3">
                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-600">
                                    Tarif PPN (%)
                                </label>
                                <input
                                    type="number"
                                    disabled
                                    placeholder="11"
                                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-600">
                                    Catatan Footer Struk
                                </label>
                                <input
                                    type="text"
                                    disabled
                                    placeholder="Terima kasih telah berbelanja!"
                                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                    {config.searchPlaceholder && (
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                            <div className="relative w-full max-w-sm">
                                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    disabled
                                    placeholder={config.searchPlaceholder}
                                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-500"
                                />
                            </div>
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                                Siap dihubungkan ke API
                            </span>
                        </div>
                    )}

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[540px] text-left text-sm">
                            <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                                <tr>
                                    {config.columns.map((column) => (
                                        <th key={column} className="px-5 py-3">
                                            {column}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td
                                        colSpan={config.columns.length}
                                        className="px-5 py-14 text-center"
                                    >
                                        <p className="text-sm font-medium text-slate-800">
                                            {config.emptyTitle}
                                        </p>
                                        <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                                            {config.emptyHint}
                                        </p>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
