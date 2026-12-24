import ModulePage from './ModulePage';

const CONFIG = {
    endpoint: '/stocks',
    actionLabel: 'Catat Stok',
    searchPlaceholder: 'Cari produk atau SKU...',
    columns: [
        ['product.sku', 'SKU'], ['product.name', 'Produk'],
        ['quantity', 'Perubahan'], ['stock_before', 'Stok Sebelum'],
        ['stock_after', 'Stok Sesudah'], ['created_at', 'Tanggal'],
    ],
    fields: [
        ['product_id', 'Produk', 'select', '/products', null, true],
        ['branch_id', 'Cabang', 'select', '/branches', null, true],
        ['quantity', 'Perubahan Stok', 'number', null, null, true],
    ],
};

export default function InventoryPage(props) {
    return <ModulePage config={CONFIG} {...props} />;
}
