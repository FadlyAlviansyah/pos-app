import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

const MODULES = [
    {
        title: 'Kasir (POS)',
        description: 'Siapkan keranjang belanja, hitung kembalian, dan proses transaksi.',
    },
    {
        title: 'Produk & Kategori',
        description: 'Kelola daftar menu/barang, harga jual, barcode, dan stok.',
    },
    {
        title: 'Riwayat Transaksi',
        description: 'Pantau struk penjualan harian dan ringkasan laporan.',
    },
];

export default function DashboardPage() {
    const { user, logout } = useAuth();
    const [apiStatus, setApiStatus] = useState('checking');

    useEffect(() => {
        let active = true;

        api.get('/health')
            .then(() => {
                if (active) {
                    setApiStatus('connected');
                }
            })
            .catch(() => {
                if (active) {
                    setApiStatus('disconnected');
                }
            });

        return () => {
            active = false;
        };
    }, []);

    return (
        <div className="min-h-screen bg-slate-50">
            <header className="border-b border-slate-200 bg-white">
                <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
                    <div>
                        <h1 className="text-lg font-semibold text-slate-900">
                            POS App
                        </h1>
                        <p className="text-xs text-slate-500">
                            React + Vite + Tailwind · Laravel Sanctum API
                        </p>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="text-right">
                            <p className="text-sm font-medium text-slate-900">
                                {user?.name}
                            </p>
                            <p className="text-xs text-slate-500">{user?.email}</p>
                        </div>
                        <button
                            type="button"
                            onClick={logout}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                            Keluar
                        </button>
                    </div>
                </div>
            </header>

            <main className="mx-auto max-w-6xl px-6 py-8">
                <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6">
                    <div>
                        <h2 className="text-xl font-semibold text-slate-900">
                            Selamat datang, {user?.name}
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
                            Struktur backend Laravel dan frontend React sudah terpisah dan siap dikembangkan.
                        </p>
                    </div>
                    <span
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
                            apiStatus === 'connected'
                                ? 'bg-emerald-50 text-emerald-700'
                                : apiStatus === 'checking'
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-red-50 text-red-700'
                        }`}
                    >
                        <span
                            className={`h-2 w-2 rounded-full ${
                                apiStatus === 'connected'
                                    ? 'bg-emerald-500'
                                    : apiStatus === 'checking'
                                      ? 'bg-slate-400'
                                      : 'bg-red-500'
                            }`}
                        />
                        {apiStatus === 'connected'
                            ? 'API Terhubung'
                            : apiStatus === 'checking'
                              ? 'Memeriksa API...'
                              : 'API Tidak Terjangkau'}
                    </span>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                    {MODULES.map((module) => (
                        <div
                            key={module.title}
                            className="rounded-xl border border-slate-200 bg-white p-5"
                        >
                            <h3 className="font-semibold text-slate-900">
                                {module.title}
                            </h3>
                            <p className="mt-1 text-sm text-slate-500">
                                {module.description}
                            </p>
                        </div>
                    ))}
                </div>
            </main>
        </div>
    );
}
