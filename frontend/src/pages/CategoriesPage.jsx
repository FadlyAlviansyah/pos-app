import ModulePage from './ModulePage';

const CONFIG = {
    endpoint: '/categories',
    actionLabel: 'Tambah Kategori',
    searchPlaceholder: 'Cari nama kategori...',
    columns: [
        ['name', 'Nama Kategori'], ['slug', 'Slug'], ['products_count', 'Jumlah Produk'],
    ],
    fields: [
        ['name', 'Nama Kategori', 'text', null, null, true],
        ['slug', 'Slug', 'text'],
    ],
};

export default function CategoriesPage(props) {
    return <ModulePage config={CONFIG} {...props} />;
}
