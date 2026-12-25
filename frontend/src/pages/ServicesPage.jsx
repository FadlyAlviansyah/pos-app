import ModulePage from './ModulePage';

const CONFIG = {
    endpoint: '/services',
    actionLabel: 'Tambah Layanan',
    searchPlaceholder: 'Cari nama layanan...',
    columns: [
        ['code', 'Kode'], ['name', 'Nama Layanan'], ['category.name', 'Kategori'],
        ['price', 'Harga'], ['duration_minutes', 'Durasi (menit)'], ['is_active', 'Status'],
    ],
    fields: [
        ['code', 'Kode Layanan', 'text', null, null, true],
        ['name', 'Nama Layanan', 'text', null, null, true],
        ['category_id', 'Kategori', 'select', '/categories'],
        ['description', 'Deskripsi', 'textarea'],
        ['price', 'Harga', 'number', null, null, true],
        ['duration_minutes', 'Durasi (menit)', 'number', null, null, true],
        ['is_active', 'Aktif', 'checkbox'],
    ],
};

export default function ServicesPage(props) {
    return <ModulePage config={CONFIG} {...props} />;
}
