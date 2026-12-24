import ModulePage from './ModulePage';

const CONFIG = {
    endpoint: '/users',
    actionLabel: 'Tambah Pengguna',
    searchPlaceholder: 'Cari nama atau email pengguna...',
    columns: [
        ['name', 'Nama'], ['email', 'Email'], ['role', 'Role'],
        ['branch.name', 'Cabang'],
    ],
    fields: [
        ['name', 'Nama', 'text', null, null, true],
        ['email', 'Email', 'email', null, null, true],
        ['password', 'Password', 'password', null, null, true, false],
        ['role', 'Role', 'select', null, [
            ['staff', 'Staff'], ['manager', 'Manager'], ['owner', 'Owner'], ['admin', 'Admin'],
        ], true],
        ['business_id', 'Bisnis', 'select', '/businesses'],
        ['branch_id', 'Cabang', 'select', '/branches'],
    ],
};

export default function UsersPage(props) {
    return <ModulePage config={CONFIG} {...props} />;
}
