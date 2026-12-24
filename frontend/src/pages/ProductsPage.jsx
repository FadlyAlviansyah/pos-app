import ModulePage from './ModulePage';

const CONFIG = {
    endpoint: '/products',
    actionLabel: 'Tambah Produk',
    searchPlaceholder: 'Cari nama produk atau SKU...',
    columns: [
        ['sku', 'SKU'], ['name', 'Nama Produk'], ['category.name', 'Kategori'],
        ['price', 'Harga'], ['stock', 'Stok'], ['is_active', 'Status'],
    ],
    fields: [
        ['sku', 'SKU', 'text', null, null, true],
        ['name', 'Nama Produk', 'text', null, null, true],
        ['category_id', 'Kategori', 'select', '/categories'],
        ['price', 'Harga', 'number', null, null, true],
        ['stock', 'Stok', 'number'],
        ['min_stock', 'Stok Minimum', 'number'],
        ['is_active', 'Aktif', 'checkbox'],
    ],
};

export default function ProductsPage(props) {
    return <ModulePage config={CONFIG} {...props} />;
}
