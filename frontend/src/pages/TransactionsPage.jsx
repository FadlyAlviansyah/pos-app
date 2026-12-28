import ModulePage from './ModulePage';

function TransactionExpandedRow({ data }) {
    const transactions = data || [];

    console.log(transactions);

    return (
        <div className="p-4 bg-gray-50">
            <h3 className="text-md font-semibold mb-2 px-4">Detail Transaksi</h3>
            <div className="px-4 py-2 grid grid-cols-6">
                <div className="mb-2 lg:col-span-3">
                    <p className="text-sm"><span className="font-semibold">Kasir: </span>{transactions.user.name}</p>
                    <p className="text-sm"><span className="font-semibold">Cabang: </span>{transactions.branch ? transactions.branch.name : '-'}</p>
                </div>
                <div className="mb-2 lg:col-span-3">
                    <p className="text-sm"><span className="font-semibold">Pelanggan: </span>{transactions.customer ? transactions.customer.name : '-'}</p>
                    <p className="text-sm"><span className="font-semibold">Poin Yang Didapatkan: </span>{transactions.points_earned}</p>
                    <p className="text-sm"><span className="font-semibold">Poin Yang Digunakan: </span>{transactions.points_redeemed}</p>
                </div>
            </div>
            <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-100">
                    <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-700">Produk</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-700">Jumlah</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-700">Harga</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-700">Subtotal</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-sm">
                    {transactions.items.map((item) => (
                        <tr key={item.id}>
                            <td className="px-4 py-2">{item.product_name}</td>
                            <td className="px-4 py-2">{item.quantity}</td>
                            <td className="px-4 py-2">{item.price}</td>
                            <td className="px-4 py-2">{item.subtotal}</td>
                        </tr>
                    ))}
                    <tr className="bg-gray-100">
                        <td className="px-4 py-2 font-semibold" colSpan="3">Pajak</td>
                        <td className="px-4 py-2">{transactions.tax}</td>
                    </tr>
                    <tr className="">
                        <td className="px-4 py-2 font-semibold" colSpan="3">Total</td>
                        <td className="px-4 py-2">{transactions.total}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    ); 
}   


const CONFIG = {
    endpoint: '/transactions',
    searchPlaceholder: 'Cari nomor struk atau metode pembayaran...',
    expandableRowsComponent: TransactionExpandedRow,
    columns: [
        ['invoice_number', 'No. Struk'],
        ['created_at', 'Tanggal'],
        ['payment_method', 'Metode'],
        ['total', 'Total'],
        ['status', 'Status'],
    ],
    fields: [
        ['branch_id', 'Cabang', 'select', '/branches'],
        ['customer_id', 'Pelanggan', 'select', '/customers'],
        ['payment_method', 'Metode Pembayaran', 'select', null, [
            ['cash', 'Tunai'], ['qris', 'QRIS'], ['transfer', 'Transfer'], ['debit', 'Debit'],
        ], true],
        ['discount', 'Diskon', 'number'],
        ['tax', 'Pajak', 'number'],
        ['paid_amount', 'Jumlah Dibayar', 'number'],
        ['status', 'Status', 'select', null, [['completed', 'Selesai'], ['cancelled', 'Dibatalkan']]],
        ['notes', 'Catatan', 'textarea'],
    ],
};

export default function TransactionsPage(props) {
    return <ModulePage config={CONFIG} {...props} />;
}
