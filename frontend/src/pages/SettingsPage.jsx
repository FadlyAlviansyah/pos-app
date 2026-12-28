import { useEffect, useState } from 'react';
import api from '../lib/api';

export default function SettingsPage({ title, subtitle, icon: Icon }) {
    const [form, setForm] = useState({});
    const [user, setUser] = useState({});
    const [business, setBusiness] = useState({});
    const [branch, setBranch] = useState({});
    const [message, setMessage] = useState('');

    const canEditBusiness = ['admin', 'owner'].includes(user?.role);
    const canEditBranch = ['admin', 'owner', 'manager'].includes(user?.role);
    const hasBranch = Boolean(user?.branch_id);

    function slugify(value) {
        return value
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
    }

    useEffect(() => {
        api.get('/auth/me')
            .then((response) => {
                const currentUser = response.data.user ?? {};
                setUser(currentUser);
                setBusiness(currentUser.business ?? {});
                setBranch(currentUser.branch ?? {});
            })
            .catch(() => setMessage('Gagal memuat data pengguna.'));
    }, []);

    async function submit(event) {
        event.preventDefault();
        try {
            await api.put('/settings', {
                ...form,
                ...(canEditBusiness ? { business } : {}),
                ...(hasBranch && canEditBranch ? { branch } : {}),
            });
            setMessage('Pengaturan berhasil disimpan.');
        } catch (requestError) {
            setMessage(requestError.response?.data?.message || 'Gagal menyimpan pengaturan.');
        }
    }

    const taxAndReceiptCard = (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
                <h3 className="font-semibold">Pajak</h3>
                {!canEditBusiness && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">
                        Hanya lihat
                    </span>
                )}
            </div>
            <label className="block text-xs font-medium text-slate-600">
                Tarif PPN (%)
                <input
                    type="number"
                    min="0"
                    max="100"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                    value={business.tax_rate ?? 0}
                    disabled={!canEditBusiness}
                    onChange={(event) => setBusiness({ ...business, tax_rate: event.target.value === '' ? '' : Number(event.target.value), }) }
                />
            </label>
        </div>
    );

    return (
        <form onSubmit={submit} className="space-y-6">
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                </div>
                <div>
                    <h2 className="text-base font-semibold">{title}</h2>
                    <p className="text-sm text-slate-500">{subtitle}</p>
                </div>
            </div>

            {message && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                    {message}
                </div>
            )}

            <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <h3 className="font-semibold">Informasi Bisnis</h3>
                        {!canEditBusiness && (
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">
                                Hanya lihat
                            </span>
                        )}
                    </div>

                    <label className="block text-xs font-medium text-slate-600">
                        Nama Bisnis
                        <input
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                            value={business.name ?? ''}
                            disabled={!canEditBusiness}
                            onChange={(event) => {
                                const name = event.target.value;
                                setBusiness({
                                    ...business,
                                    name,
                                    slug: slugify(name),
                                });
                            }}
                        />
                    </label>

                    <label className="block text-xs font-medium text-slate-600">
                        Slug Bisnis
                        <input
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                            value={business.slug ?? ''}
                            disabled={!canEditBusiness}
                            onChange={(event) => setBusiness({ ...business, slug: event.target.value })}
                        />
                    </label>

                    {/* <label className="block text-xs font-medium text-slate-600">
                        Logo Bisnis
                        <input
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                            value={business.name ?? ''}
                            disabled={!canEditBusiness}
                            onChange={(event) => setBusiness({ ...business, name: event.target.value })}
                        />
                    </label> */}

                    <label className="block text-xs font-medium text-slate-600">
                        Alamat Bisnis
                        <textarea
                            rows={3}
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                            value={business.address ?? ''}
                            disabled={!canEditBusiness}
                            onChange={(event) => setBusiness({ ...business, address: event.target.value })}
                        />
                    </label>

                    <label className="block text-xs font-medium text-slate-600">
                        Nomor Telepon Bisnis
                        <input
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                            value={business.phone ?? ''}
                            disabled={!canEditBusiness}
                            onChange={(event) => setBusiness({ ...business, phone: event.target.value })}
                        />
                    </label>

                    <label className="block text-xs font-medium text-slate-600">
                        Email Bisnis
                        <input
                            type="email"
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                            value={business.email ?? ''}
                            disabled={!canEditBusiness}
                            onChange={(event) => setBusiness({ ...business, email: event.target.value })}
                        />
                    </label>
                </div>

                {hasBranch ? (
                    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                        <div className="flex items-center justify-between">
                            <h3 className="font-semibold">Informasi Cabang</h3>
                            {!canEditBranch && (
                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">
                                    Hanya lihat
                                </span>
                            )}
                        </div>

                        <label className="block text-xs font-medium text-slate-600">
                            Nama Cabang
                            <input
                                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                                value={branch.name ?? ''}
                                disabled={!canEditBranch}
                                onChange={(event) => setBranch({ ...branch, name: event.target.value })}
                            />
                        </label>

                        <label className="block text-xs font-medium text-slate-600">
                            Kode Cabang
                            <input
                                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                                value={branch.code ?? ''}
                                disabled={!canEditBranch}
                                onChange={(event) => setBranch({ ...branch, code: event.target.value })}
                            />
                        </label>

                        <label className="block text-xs font-medium text-slate-600">
                            Alamat Cabang
                            <textarea
                                rows={3}
                                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                                value={branch.address ?? ''}
                                disabled={!canEditBranch}
                                onChange={(event) => setBranch({ ...branch, address: event.target.value })}
                            />
                        </label>

                        <label className="block text-xs font-medium text-slate-600">
                            Nomor Telepon Cabang
                            <input
                                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                                value={branch.phone ?? ''}
                                disabled={!canEditBranch}
                                onChange={(event) => setBranch({ ...branch, phone: event.target.value })}
                            />
                        </label>
                    </div>
                ) : (
                    taxAndReceiptCard
                )}
            </div>

            {hasBranch && taxAndReceiptCard}

            <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white"
            >
                Simpan Pengaturan
            </button>
        </form>
    );
}