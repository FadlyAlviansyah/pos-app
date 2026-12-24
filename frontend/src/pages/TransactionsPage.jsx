import ModulePage from './ModulePage';

const CONFIG = {
    endpoint: '/transactions',
    actionLabel: 'Tambah Transaksi',
    searchPlaceholder: 'Cari nomor struk atau metode pembayaran...',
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
