export default function VouchersPage({ title, subtitle }) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            <p className="mt-2 text-sm text-slate-500">{subtitle}</p>
            <p className="mt-4 text-sm text-slate-500">Modul voucher belum memiliki tabel data API.</p>
        </div>
    );
}
