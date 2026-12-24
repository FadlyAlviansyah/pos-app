import { useEffect, useState } from 'react';
import api from '../lib/api';

export default function SettingsPage({ title, subtitle, icon: Icon }) {
    const [form, setForm] = useState({});
    const [message, setMessage] = useState('');

    useEffect(() => {
        api.get('/settings')
            .then((response) => setForm(response.data.data))
            .catch(() => setMessage('Gagal memuat pengaturan.'));
    }, []);

    async function submit(event) {
        event.preventDefault();
        try {
            await api.put('/settings', form);
            setMessage('Pengaturan berhasil disimpan.');
        } catch (requestError) {
            setMessage(requestError.response?.data?.message || 'Gagal menyimpan pengaturan.');
        }
    }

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
            {message && <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">{message}</div>}
            <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="font-semibold">Informasi Toko</h3>
                    <label className="block text-xs font-medium text-slate-600">
                        Nama Toko
                        <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={form.store_name ?? ''} onChange={(event) => setForm({ ...form, store_name: event.target.value })} />
                    </label>
                    <label className="block text-xs font-medium text-slate-600">
                        Alamat
                        <textarea rows={3} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={form.store_address ?? ''} onChange={(event) => setForm({ ...form, store_address: event.target.value })} />
                    </label>
                    <label className="block text-xs font-medium text-slate-600">
                        Nomor Telepon
                        <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={form.store_phone ?? ''} onChange={(event) => setForm({ ...form, store_phone: event.target.value })} />
                    </label>
                </div>
                <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="font-semibold">Pajak & Struk</h3>
                    <label className="block text-xs font-medium text-slate-600">
                        Tarif PPN (%)
                        <input type="number" min="0" max="100" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={form.tax_rate ?? ''} onChange={(event) => setForm({ ...form, tax_rate: Number(event.target.value) })} />
                    </label>
                    <label className="block text-xs font-medium text-slate-600">
                        Footer Struk
                        <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={form.receipt_footer ?? ''} onChange={(event) => setForm({ ...form, receipt_footer: event.target.value })} />
                    </label>
                </div>
            </div>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white">Simpan Pengaturan</button>
        </form>
    );
}
