import { useEffect, useState } from 'react';
import api from '../lib/api';

export default function ReportsPage({ title, subtitle, icon: Icon }) {
    const [summary, setSummary] = useState(null);

    useEffect(() => {
        api.get('/reports/summary')
            .then((response) => setSummary(response.data.data))
            .catch(() => setSummary(null));
    }, []);

    const cards = summary ? [
        ['Jumlah Transaksi', summary.transaction_count],
        ['Omzet Kotor', `Rp ${Number(summary.gross_revenue).toLocaleString('id-ID')}`],
        ['Diskon', `Rp ${Number(summary.discount).toLocaleString('id-ID')}`],
        ['Omzet Bersih', `Rp ${Number(summary.net_revenue).toLocaleString('id-ID')}`],
        ['Omzet Hari Ini', `Rp ${Number(summary.today_revenue).toLocaleString('id-ID')}`],
    ] : [];

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                </div>
                <div>
                    <h2 className="text-base font-semibold">{title}</h2>
                    <p className="text-sm text-slate-500">{subtitle}</p>
                </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {cards.map(([label, value]) => (
                    <div key={label} className="rounded-xl border border-slate-200 bg-white p-5">
                        <p className="text-xs text-slate-500">{label}</p>
                        <p className="mt-2 text-xl font-semibold text-slate-900">{value}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}
