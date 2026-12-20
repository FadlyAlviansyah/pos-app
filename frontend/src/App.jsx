import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { ALL_NAV_ITEMS } from './config/navigation';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppLayout from './layouts/AppLayout';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import ModuleSectionPage from './pages/ModuleSectionPage';
import PosPage from './pages/PosPage';

const MODULE_ITEMS = ALL_NAV_ITEMS.filter(
    (item) => item.id !== 'dashboard' && item.id !== 'pos',
);

function RoleRoute({ allowedRoles }) {
    const { user } = useAuth();
    const userRole = user?.role || 'cashier';

    if (!allowedRoles.includes(userRole)) {
        return <Navigate to="/dashboard" replace />;
    }

    return <Outlet />;
}

function AppRoutes() {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
                Memuat sesi...
            </div>
        );
    }

    if (!user) {
        return (
            <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
        );
    }

    return (
        <Routes>
            <Route path="/login" element={<Navigate to="/dashboard" replace />} />

            <Route element={<AppLayout />}>
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/pos" element={<PosPage />} />

                {MODULE_ITEMS.map((item) => {
                    const isAdminOnly = !item.roles.includes('cashier');
                    const element = (
                        <ModuleSectionPage
                            pageId={item.id}
                            title={item.label}
                            subtitle={item.subtitle}
                            icon={item.icon}
                        />
                    );

                    if (isAdminOnly) {
                        return (
                            <Route
                                key={item.id}
                                element={<RoleRoute allowedRoles={item.roles} />}
                            >
                                <Route path={item.path} element={element} />
                            </Route>
                        );
                    }

                    return (
                        <Route
                            key={item.id}
                            path={item.path}
                            element={element}
                        />
                    );
                })}

                <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Route>
        </Routes>
    );
}

export default function App() {
    return (
        <AuthProvider>
            <AppRoutes />
        </AuthProvider>
    );
}
