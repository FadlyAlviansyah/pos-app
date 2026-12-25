import ModulePage from './ModulePage';

const CONFIG = {
    endpoint: '/categories',
    actionLabel: 'Tambah Kategori',
    searchPlaceholder: 'Cari nama kategori...',
    slugSource: 'name',
    columns: [
        ['name', 'Nama Kategori'], ['slug', 'Slug'], ['total_items', 'Jumlah Produk/Layanan'],
    ],
    fields: [
        ['name', 'Nama Kategori', 'text', null, null, true],
        ['slug', 'Slug', 'text', null, null, true],
    ],
};

export default function CategoriesPage(props) {
    return <ModulePage config={CONFIG} {...props} />;
}
