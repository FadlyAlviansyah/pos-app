import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { ALL_NAV_ITEMS, CATALOG_TABS, SETTINGS_TABS } from './config/navigation';
import TabbedPage from './components/TabbedPage';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ConfirmProvider } from './context/ConfirmContext';
import { PageLoader, TopProgressBar } from './components/Loading';
import AppLayout from './layouts/AppLayout';
import BusinessesPage from './pages/BusinessesPage';
import BranchesPage from './pages/BranchesPage';
import BookingsPage from './pages/BookingsPage';
import CategoriesPage from './pages/CategoriesPage';
import CustomersPage from './pages/CustomersPage';
import DashboardPage from './pages/DashboardPage';
import InventoryPage from './pages/InventoryPage';
import LoginPage from './pages/LoginPage';
import PosPage from './pages/PosPage';
import CheckoutPage from './pages/CheckoutPage';
import ProductsPage from './pages/ProductsPage';
import ReportsPage from './pages/ReportsPage';
import ServicesPage from './pages/ServicesPage';
import SettingsPage from './pages/SettingsPage';
import TransactionsPage from './pages/TransactionsPage';
import ReceiptPage from './pages/ReceiptPage';
import UsersPage from './pages/UsersPage';
import VouchersPage from './pages/VouchersPage';

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 60_000,
            gcTime: 10 * 60_000,
            refetchOnWindowFocus: false,
            retry: 1,
        },
    },
});

const PAGE_COMPONENTS = {
    transactions: TransactionsPage,
    products: ProductsPage,
    services: ServicesPage,
    servicesbookings: BookingsPage,
    categories: CategoriesPage,
    inventory: InventoryPage,
    customers: CustomersPage,
    users: UsersPage,
    businesses: BusinessesPage,
    branches: BranchesPage,
    reports: ReportsPage,
    settings: SettingsPage,
    vouchers: VouchersPage,
};

const MODULE_ITEMS = ALL_NAV_ITEMS.filter(
    (item) => item.id !== 'dashboard' && item.id !== 'pos',
);

function RoleRoute({ allowedRoles }) {
    const { user } = useAuth();
    const userRole = user?.role || 'staff';

    if (!allowedRoles.includes(userRole)) {
        return <Navigate to="/dashboard" replace />;
    }

    return <Outlet />;
}

function AppRoutes() {
    const { user, loading } = useAuth();

    if (loading) {
        return <PageLoader label="Memuat sesi..." fullScreen />;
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
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/checkout/result" element={<CheckoutPage />} />
                <Route path="/transactions/:transactionId/receipt" element={<ReceiptPage />} />

                {MODULE_ITEMS.map((item) => {
                    const isAdminOnly = !item.roles.includes('staff');
                    const PageComponent = PAGE_COMPONENTS[item.id];
                    const pageElement = (
                        <PageComponent
                            title={item.label}
                            subtitle={item.subtitle}
                            icon={item.icon}
                        />
                    );
                    const isCatalog = CATALOG_TABS.some((tab) => tab.path === item.path);
                    const isSettings = SETTINGS_TABS.some((tab) => tab.path === item.path);
                    const element = isCatalog
                        ? <TabbedPage tabs={CATALOG_TABS}>{pageElement}</TabbedPage>
                        : isSettings
                            ? <TabbedPage tabs={SETTINGS_TABS}>{pageElement}</TabbedPage>
                            : pageElement;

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
        <QueryClientProvider client={queryClient}>
            <ConfirmProvider>
                <AuthProvider>
                    <TopProgressBar />
                    <Toaster position="top-right" richColors closeButton duration={3500} />
                    <AppRoutes />
                </AuthProvider>
            </ConfirmProvider>
        </QueryClientProvider>
    );
}
