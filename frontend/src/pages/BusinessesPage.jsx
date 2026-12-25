import ModulePage from './ModulePage';

function BusinessExpandedRow({ data }) {
    const branches = data.branches || [];

    return (
        <div className="bg-slate-50 px-6 py-4">
            <h4 className="mb-3 text-sm font-semibold text-slate-900">Daftar Cabang</h4>
            {branches.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada cabang.</p>
            ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                        <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                            <tr>
                                <th className="px-4 py-2.5">Nama Cabang</th>
                                <th className="px-4 py-2.5">Kode</th>
                                <th className="px-4 py-2.5">Alamat</th>
                                <th className="px-4 py-2.5">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {branches.map((branch) => (
                                <tr key={branch.id} className="hover:bg-slate-50">
                                    <td className="px-4 py-2.5 font-medium text-slate-800">{branch.name}</td>
                                    <td className="px-4 py-2.5">{branch.code || '-'}</td>
                                    <td className="px-4 py-2.5">{branch.address || '-'}</td>
                                    <td className="px-4 py-2.5">
                                        {branch.is_active ? 'Aktif' : 'Nonaktif'}
                                    </td>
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
    endpoint: '/businesses',
    actionLabel: 'Tambah Bisnis',
    searchPlaceholder: 'Cari bisnis...',
    slugSource: 'name',
    expandableRowsComponent: BusinessExpandedRow,
    defaults: {
        status: 'active',
    },
    rowAction: {
        label: 'Tambah Cabang',
        endpoint: '/branches',
        defaults: {
            is_active: true,
        },
        contextLabel: (business) => business.name,
        fields: [
            ['name', 'Nama Cabang', 'text', null, null, true],
            ['code', 'Kode', 'text', null, null, true],
            ['address', 'Alamat', 'textarea', null, null, false],
            ['phone', 'Telepon', 'text'],
            ['is_active', 'Cabang Aktif', 'checkbox'],
        ],
        buildPayload: (business, form) => ({
            ...form,
            business_id: business.id,
        }),
    },
    columns: [
        ['name', 'Nama Bisnis'], ['slug', 'Slug'], ['email', 'Email Bisnis'], ['phone', 'Telepon Bisnis'], ['branches_count', 'Jumlah Cabang'], ['employee_count', 'Jumlah Karyawan'], ['status', 'Status'],
    ],
    fields: [
        ['name', 'Nama Bisnis', 'text', null, null, true],
        ['slug', 'Slug', 'text', null, null, true],
        ['email', 'Email Bisnis', 'email'],
        ['phone', 'Telepon Bisnis', 'text'],
        ['address', 'Alamat', 'textarea'],
        ['logo', 'Logo (URL)', 'text'],
        ['status', 'Status', 'select', null, [
            ['active', 'Aktif'], ['inactive', 'Nonaktif'], ['suspended', 'Ditangguhkan'],
        ], true],
        ['owner_name', 'Nama Owner', 'text', null, null, true, true, true],
        ['owner_email', 'Email Owner', 'email', null, null, true, true, true],
        ['owner_password', 'Password Owner', 'password', null, null, true, true, true],
    ],
};

export default function BusinessesPage(props) {
    return <ModulePage config={CONFIG} {...props} />;
}
