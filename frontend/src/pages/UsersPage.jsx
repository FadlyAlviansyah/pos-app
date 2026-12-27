import ModulePage from './ModulePage';

const ROLE_LEVEL = {
    staff: 0,
    manager: 1,
    owner: 2,
    admin: 3,
};

const ROLE_OPTIONS = [
    ['staff', 'Staff'],
    ['manager', 'Manager'],
    ['owner', 'Owner'],
    ['admin', 'Admin'],
];

const canManageRole = (row, user) => (
    (ROLE_LEVEL[user?.role] ?? -1) > (ROLE_LEVEL[row?.role] ?? -1)
);

const CONFIG = {
    endpoint: '/users',
    actionLabel: 'Tambah Pengguna',
    searchPlaceholder: 'Cari nama atau email pengguna...',
    preparePayload: (payload, user) => {
        if (['owner', 'manager'].includes(user?.role)) {
            payload.business_id = user.business_id;
        }

        if (user?.role === 'manager') {
            payload.branch_id = user.branch_id;
        }

        return payload;
    },
    canEditRow: canManageRole,
    canDeleteRow: canManageRole,
    getFieldChoices: (key, user) => (
        key === 'role'
            ? ROLE_OPTIONS.filter(([role]) => (
                ROLE_LEVEL[role] < (ROLE_LEVEL[user?.role] ?? -1)
            ))
            : null
    ),
    columns: [
        ['name', 'Nama'], ['email', 'Email'], ['role', 'Role'],
        ['branch.name', 'Cabang'],
    ],
    fields: [
        ['name', 'Nama', 'text', null, null, true],
        ['email', 'Email', 'email', null, null, true],
        ['password', 'Password', 'password', null, null, true, false],
        ['role', 'Role', 'select', null, ROLE_OPTIONS, true],
        ['business_id', 'Bisnis', 'select', '/businesses', null, false, true, false, ['owner', 'manager']],
        ['branch_id', 'Cabang', 'select', '/branches', null, false, true, false, ['manager']],
    ],
};

export default function UsersPage(props) {
    return <ModulePage config={CONFIG} {...props} />;
}
