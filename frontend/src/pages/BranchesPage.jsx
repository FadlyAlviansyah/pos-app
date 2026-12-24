import ModulePage from './ModulePage';

function BranchesExpandedRow({ data }) {
    const employees = data.users || [];

    return (
        <div className="bg-slate-50 px-6 py-4">
            <h4 className="mb-3 text-sm font-semibold text-slate-900">Daftar Karyawan</h4>
            {employees.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada karyawan.</p>
            ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                        <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                            <tr>
                                <th className="px-4 py-2.5">Nama Karyawan</th>
                                <th className="px-4 py-2.5">Email</th>
                                <th className="px-4 py-2.5">Role</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {employees.map((employee) => (
                                <tr key={employee.id} className="hover:bg-slate-50">
                                    <td className="px-4 py-2.5 font-medium text-slate-800">{employee.name}</td>
                                    <td className="px-4 py-2.5">{employee.email || '-'}</td>
                                    <td className="px-4 py-2.5 capitalize">{employee.role || '-'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

const CONFIG = {
    endpoint: '/branches',
    actionLabel: 'Tambah Cabang',
    searchPlaceholder: 'Cari cabang...',
    expandableRowsComponent: BranchesExpandedRow,
    defaults: {
        is_active: true,
    },
    filterKey: 'is_active',
    preparePayload: (payload, user) => (
        ['owner', 'manager'].includes(user?.role)
            ? { ...payload, business_id: user.business_id }
            : payload
    ),
    rowAction: {
        label: 'Tambah Karyawan',
        endpoint: '/users',
        defaults: {
            role: 'staff',
        },
        fields: [
            ['name', 'Nama Karyawan', 'text', null, null, true],
            ['email', 'Email', 'email', null, null, true],
            ['password', 'Password', 'password', null, null, true],
            ['role', 'Role', 'select', null, [
                ['staff', 'Staff'],
                ['manager', 'Manager'],
            ], true],
        ],
        buildPayload: (branch, form) => ({
            ...form,
            business_id: branch.business_id,
            branch_id: branch.id,
        }),
    },
    columns: [
        ['business.name', 'Bisnis'],
        ['code', 'Kode'],
        ['name', 'Nama Cabang'],
        ['phone', 'Telepon Cabang'],
        ['users_count', 'Jumlah Karyawan'],
        ['is_active', 'Status'],
    ],
    fields: [
        ['business_id', 'Bisnis', 'select', '/branches/businesses', null, true, true, false, ['owner', 'manager']],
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
