import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
    CashRegisterIcon,
    CloseIcon,
    LogoutIcon,
    MenuIcon,
} from '../components/Icons';
import { getNavItemByPath, getVisibleNavGroups } from '../config/navigation';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import api from '../lib/api';

const ROLE_LABELS = {
    admin: 'Admin',
    staff: 'Kasir',
};

function getInitials(name) {
    if (!name) {
        return 'U';
    }

    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join('');
}

export default function AppLayout() {
    const { user, logout } = useAuth();
    const confirm = useConfirm();
    const { pathname } = useLocation();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [apiStatus, setApiStatus] = useState('checking');

    const navGroups = getVisibleNavGroups(user?.role);
    const currentNav = getNavItemByPath(pathname);
    const roleLabel = ROLE_LABELS[user?.role] || user?.role || 'Pengguna';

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

    const sidebarContent = (
        <div className="flex h-full flex-col bg-white">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-5">
                <Link
                    to="/dashboard"
                    onClick={() => setSidebarOpen(false)}
                    className="flex items-center gap-3 text-left"
                >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                        <CashRegisterIcon className="h-5 w-5" />
                    </div>
                    <div>
                        <p className="text-sm font-semibold leading-tight text-slate-900">
                            POS App
                        </p>
                        <p className="text-xs text-slate-500">
                            Point of Sale
                        </p>
                    </div>
                </Link>
                <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
                    aria-label="Tutup menu"
                >
                    <CloseIcon className="h-5 w-5" />
                </button>
            </div>

            <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
                {navGroups.map((group) => (
                    <div key={group.label}>
                        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            {group.label}
                        </p>
                        <ul className="space-y-1">
                            {group.items.map((item) => {
                                const Icon = item.icon;

                                return (
                                    <li key={item.id}>
                                        <NavLink
                                            to={item.path}
                                            onClick={() => setSidebarOpen(false)}
                                            className={({ isActive }) =>
                                                `flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive
                                                    ? 'bg-indigo-50 text-indigo-700'
                                                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                                }`
                                            }
                                        >
                                            {({ isActive }) => (
                                                <>
                                                    <Icon
                                                        className={`h-[18px] w-[18px] shrink-0 ${isActive
                                                                ? 'text-indigo-600'
                                                                : 'text-slate-400'
                                                            }`}
                                                    />
                                                    <span className="truncate">
                                                        {item.label}
                                                    </span>
                                                </>
                                            )}
                                        </NavLink>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </nav>

            <div className="shrink-0 border-t border-slate-200 p-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                        {getInitials(user?.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">
                            {user?.name}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                            <span className="capitalize">{roleLabel}</span> · {user?.email}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={async () => {
                        const ok = await confirm({
                            title: 'Keluar dari aplikasi?',
                            message: 'Sesi login Anda akan berakhir dan Anda perlu masuk kembali.',
                            confirmText: 'Keluar',
                            cancelText: 'Batal',
                            variant: 'warning',
                        });
                        if (ok) logout();
                    }}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition cursor-pointer hover:bg-slate-50 hover:text-red-600"
                >
                    <LogoutIcon className="h-4 w-4" />
                    Keluar
                </button>
            </div>
        </div>
    );

    return (
        <div className="flex min-h-screen bg-slate-50">
            <aside className="hidden lg:fixed lg:inset-y-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-200">
                {sidebarContent}
            </aside>

            {sidebarOpen && (
                <div className="fixed inset-0 z-40 flex lg:hidden">
                    <div
                        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
                        onClick={() => setSidebarOpen(false)}
                        aria-hidden="true"
                    />
                    <aside className="relative z-50 flex w-72 max-w-[85vw] flex-col shadow-xl">
                        {sidebarContent}
                    </aside>
                </div>
            )}

            <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
                <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
                    <div className="flex min-w-0 items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                            aria-label="Buka menu"
                        >
                            <MenuIcon className="h-5 w-5" />
                        </button>
                        <div className="min-w-0">
                            <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
                                {currentNav.label}
                            </h1>
                            <p className="hidden truncate text-xs text-slate-500 sm:block">
                                {currentNav.subtitle}
                            </p>
                        </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
                        <span
                            className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium sm:inline-flex ${apiStatus === 'connected'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : apiStatus === 'checking'
                                        ? 'bg-slate-100 text-slate-600'
                                        : 'bg-red-50 text-red-700'
                                }`}
                        >
                            <span
                                className={`h-1.5 w-1.5 rounded-full ${apiStatus === 'connected'
                                        ? 'bg-emerald-500'
                                        : apiStatus === 'checking'
                                            ? 'bg-slate-400'
                                            : 'bg-red-500'
                                    }`}
                            />
                            {apiStatus === 'connected'
                                ? 'API Aktif'
                                : apiStatus === 'checking'
                                    ? 'Memeriksa...'
                                    : 'API Offline'}
                        </span>

                        {pathname !== '/pos' && (
                            <Link
                                to="/pos"
                                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
                            >
                                <CashRegisterIcon className="h-4 w-4" />
                                <span className="hidden sm:inline">
                                    Buka Kasir
                                </span>
                            </Link>
                        )}
                    </div>
                </header>

                <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
