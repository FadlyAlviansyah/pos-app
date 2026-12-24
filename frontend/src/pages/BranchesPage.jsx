import ModulePage from './ModulePage';

const CONFIG = {
    endpoint: '/branches',
    actionLabel: 'Tambah Cabang',
    defaults: {
        is_active: true,
    },
    filterKey: 'is_active',
    columns: [
        ['business.name', 'Bisnis'],
        ['code', 'Kode'],
        ['name', 'Nama Cabang'],
        ['phone', 'Telepon'],
        ['users_count', 'Jumlah Pengguna'],
        ['is_active', 'Status'],
    ],
    fields: [
        ['business_id', 'Bisnis', 'select', '/branches/businesses', null, true],
        ['code', 'Kode Cabang', 'text', null, null, true],
        ['name', 'Nama Cabang', 'text', null, null, true],
        ['address', 'Alamat', 'textarea'],
        ['phone', 'Telepon', 'text'],
        ['is_active', 'Cabang Aktif', 'checkbox'],
    ],
};

export default function BranchesPage(props) {
    return <ModulePage config={CONFIG} {...props} />;
}
