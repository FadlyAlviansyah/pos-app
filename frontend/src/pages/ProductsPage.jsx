import ModulePage from './ModulePage';

function ProductBranchesExpandedRow({ data }) {
    const branchStocks = data.branch_stocks || [];

    return (
        <div className="bg-slate-50 px-6 py-4">
            <h4 className="mb-3 text-sm font-semibold text-slate-900">Stok Per Cabang</h4>
            {branchStocks.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada stok cabang untuk produk ini.</p>
            ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                        <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                            <tr>
                                <th className="px-4 py-2.5">Kode</th>
                                <th className="px-4 py-2.5">Cabang</th>
                                <th className="px-4 py-2.5 text-right">Stok</th>
                                <th className="px-4 py-2.5 text-right">Min. Stok</th>
                                <th className="px-4 py-2.5 text-right">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {branchStocks.map((entry) => {
                                const isOut = entry.stock <= 0;
                                const isLow = !isOut && entry.stock <= entry.min_stock;

                                return (
                                    <tr key={entry.id} className="hover:bg-slate-50">
                                        <td className="px-4 py-2.5 text-xs text-slate-500">{entry.branch_code || '-'}</td>
                                        <td className="px-4 py-2.5 font-medium text-slate-800">{entry.branch_name || '-'}</td>
                                        <td className="px-4 py-2.5 text-right font-semibold">{entry.stock}</td>
                                        <td className="px-4 py-2.5 text-right text-slate-500">{entry.min_stock}</td>
                                        <td className="px-4 py-2.5 text-right">
                                            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                                                isOut
                                                    ? 'bg-rose-50 text-rose-700'
                                                    : isLow
                                                        ? 'bg-amber-50 text-amber-700'
                                                        : 'bg-emerald-50 text-emerald-700'
                                            }`}>
                                                {isOut ? 'Habis' : isLow ? 'Menipis' : 'Aman'}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

const CONFIG = {
    endpoint: '/products',
    actionLabel: 'Tambah Produk',
    searchPlaceholder: 'Cari nama produk atau SKU...',
    expandableRowsComponent: ProductBranchesExpandedRow,
    defaults: {
        is_active: true,
        min_stock: 5,
    },
    rowAction: {
        label: 'Atur Stok',
        endpoint: '/stocks',
        contextLabel: (product) => `${product.name} (${product.sku})`,
        defaults: {
            type: 'in',
        },
        fields: [
            ['branch_id', 'Cabang', 'select', '/branches', null, true],
            ['type', 'Jenis Perubahan', 'select', null, [
                ['in', 'Tambah Stok (+)'],
                ['out', 'Kurangi Stok (−)'],
                ['adjustment', 'Set Stok Akhir'],
            ], true],
            ['quantity', 'Jumlah', 'number', null, null, true],
            ['notes', 'Catatan', 'text'],
        ],
        buildPayload: (product, form) => ({
            product_id: product.id,
            branch_id: Number(form.branch_id),
            type: form.type,
            quantity: Number(form.quantity),
            notes: form.notes || undefined,
        }),
    },
    columns: [
        ['sku', 'SKU'],
        ['name', 'Nama Produk'],
        ['category.name', 'Kategori'],
        ['price', 'Harga'],
        ['stock', 'Stok'],
        ['is_active', 'Status'],
    ],
    fields: [
        ['sku', 'SKU', 'text', null, null, true],
        ['name', 'Nama Produk', 'text', null, null, true],
        ['category_id', 'Kategori', 'select', '/categories'],
        ['price', 'Harga', 'number', null, null, true],
        ['branch_id', 'Cabang Stok Awal', 'select', '/branches', null, false, false, true, ['manager', 'staff']],
        ['stock', 'Stok Awal', 'number', null, null, false, false, true],
        ['min_stock', 'Stok Minimum Default', 'number'],
        ['is_active', 'Aktif', 'checkbox'],
    ],
};

export default function ProductsPage(props) {
    return <ModulePage config={CONFIG} {...props} />;
}
