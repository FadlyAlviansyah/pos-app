import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
    CashRegisterIcon,
    CloseIcon,
    LogoutIcon,
    MenuIcon,
} from '../components/Icons';
import { getNavItemByPath, getVisibleNavItems } from '../config/navigation';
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
    const [collapsed, setCollapsed] = useState(() => {
        try {
            return localStorage.getItem('pos_sidebar_collapsed') === '1';
        } catch {
            return false;
        }
    });
    const [apiStatus, setApiStatus] = useState('checking');

    const navItems = getVisibleNavItems(user?.role);
    const currentNav = getNavItemByPath(pathname);
    const roleLabel = ROLE_LABELS[user?.role] || user?.role || 'Pengguna';

    function toggleCollapse() {
        setCollapsed((prev) => {
            const next = !prev;
            try {
                localStorage.setItem('pos_sidebar_collapsed', next ? '1' : '0');
            } catch {
                // ignore storage errors
            }
            return next;
        });
    }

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

    const renderSidebarContent = (isCollapsed = false) => (
        <div className="flex h-full flex-col bg-white">
            <div className={`flex h-16 shrink-0 items-center border-b border-slate-200 ${isCollapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
                <Link
                    to="/dashboard"
                    onClick={() => setSidebarOpen(false)}
                    title={isCollapsed ? 'POS App' : undefined}
                    className="flex items-center gap-3 text-left"
                >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                        <CashRegisterIcon className="h-5 w-5" />
                    </div>
                    {!isCollapsed && (
                        <div>
                            <p className="text-sm font-semibold leading-tight text-slate-900">
                                POS App
                            </p>
                            <p className="text-xs text-slate-500">
                                Point of Sale
                            </p>
                        </div>
                    )}
                </Link>
                {!isCollapsed && (
                    <button
                        type="button"
                        onClick={toggleCollapse}
                        className="hidden rounded-lg p-1.5 text-slate-400 transition cursor-pointer hover:bg-slate-100 hover:text-slate-600 lg:inline-flex"
                        aria-label="Perkecil sidebar"
                        title="Perkecil sidebar"
                    >
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M15 18l-6-6 6-6" />
                        </svg>
                    </button>
                )}
                <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
                    aria-label="Tutup menu"
                >
                    <CloseIcon className="h-5 w-5" />
                </button>
            </div>

            {isCollapsed && (
                <div className="hidden justify-center border-b border-slate-100 py-2 lg:flex">
                    <button
                        type="button"
                        onClick={toggleCollapse}
                        className="rounded-lg p-1.5 text-slate-400 transition cursor-pointer hover:bg-slate-100 hover:text-slate-600"
                        aria-label="Perbesar sidebar"
                        title="Perbesar sidebar"
                    >
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M9 18l6-6-6-6" />
                        </svg>
                    </button>
                </div>
            )}

            <nav className={`flex-1 overflow-y-auto py-4 ${isCollapsed ? 'px-2' : 'px-3'}`}>
                <ul className="space-y-1">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const isItemActive = item.matchPaths
                            ? item.matchPaths.includes(pathname)
                            : pathname === item.path;

                        return (
                            <li key={item.id}>
                                <NavLink
                                    to={item.path}
                                    onClick={() => setSidebarOpen(false)}
                                    title={isCollapsed ? item.label : undefined}
                                    className={`flex w-full items-center rounded-lg text-sm font-medium transition ${
                                        isCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5'
                                    } ${isItemActive
                                        ? 'bg-indigo-50 text-indigo-700'
                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                    }`}
                                >
                                    <Icon
                                        className={`h-[18px] w-[18px] shrink-0 ${isItemActive
                                                ? 'text-indigo-600'
                                                : 'text-slate-400'
                                            }`}
                                    />
                                    {!isCollapsed && (
                                        <span className="truncate">
                                            {item.label}
                                        </span>
                                    )}
                                </NavLink>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            <div className={`shrink-0 border-t border-slate-200 ${isCollapsed ? 'p-2.5' : 'p-4'}`}>
                <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
                    <div
                        title={isCollapsed ? `${user?.name || ''} (${roleLabel})` : undefined}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700"
                    >
                        {getInitials(user?.name)}
                    </div>
                    {!isCollapsed && (
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-900">
                                {user?.name}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                                <span className="capitalize">{roleLabel}</span> · {user?.email}
                            </p>
                        </div>
                    )}
                </div>
                <button
                    type="button"
                    title={isCollapsed ? 'Keluar' : undefined}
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
                    className={`mt-3 flex w-full items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 transition cursor-pointer hover:bg-slate-50 hover:text-red-600 ${
                        isCollapsed ? 'p-2' : 'gap-2 px-3 py-2'
                    }`}
                >
                    <LogoutIcon className="h-4 w-4" />
                    {!isCollapsed && 'Keluar'}
                </button>
            </div>
        </div>
    );

    return (
        <div className="flex min-h-screen bg-slate-50">
            <aside className={`hidden transition-[width] duration-200 lg:fixed lg:inset-y-0 lg:z-30 lg:flex lg:flex-col lg:border-r lg:border-slate-200 ${collapsed ? 'lg:w-20' : 'lg:w-64'}`}>
                {renderSidebarContent(collapsed)}
            </aside>

            {sidebarOpen && (
                <div className="fixed inset-0 z-40 flex lg:hidden">
                    <div
                        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
                        onClick={() => setSidebarOpen(false)}
                        aria-hidden="true"
                    />
                    <aside className="relative z-50 flex w-72 max-w-[85vw] flex-col shadow-xl">
                        {renderSidebarContent(false)}
                    </aside>
                </div>
            )}

            <div className={`flex min-w-0 flex-1 flex-col transition-[padding] duration-200 ${collapsed ? 'lg:pl-20' : 'lg:pl-64'}`}>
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
                </header>

                <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
