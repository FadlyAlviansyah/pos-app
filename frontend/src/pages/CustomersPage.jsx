import ModulePage from './ModulePage';

const CONFIG = {
    endpoint: '/customers',
    actionLabel: 'Tambah Pelanggan',
    searchPlaceholder: 'Cari nama, email, atau nomor telepon...',
    columns: [
        ['name', 'Nama'], ['phone', 'Telepon'], ['email', 'Email'],
        ['points', 'Poin'], ['transactions_count', 'Jumlah Transaksi'],
    ],
    fields: [
        ['name', 'Nama', 'text', null, null, true],
        ['phone', 'No. Telepon', 'text', null, null, true],
        ['email', 'Email', 'email'],
        ['address', 'Alamat', 'textarea'],
        ['points', 'Poin', 'number'],
    ],
};

export default function CustomersPage(props) {
    return <ModulePage config={CONFIG} {...props} />;
}
