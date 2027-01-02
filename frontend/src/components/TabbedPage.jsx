import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function TabbedPage({ tabs, children }) {
    const { user } = useAuth();
    const role = user?.role || 'staff';
    const visibleTabs = tabs.filter((tab) => tab.roles.includes(role));

    if (visibleTabs.length <= 1) {
        return children;
    }

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs">
                {visibleTabs.map((tab) => (
                    <NavLink
                        key={tab.path}
                        to={tab.path}
                        className={({ isActive }) =>
                            `rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                                isActive
                                    ? 'bg-indigo-600 text-white shadow-xs'
                                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                            }`
                        }
                    >
                        {tab.label}
                    </NavLink>
                ))}
            </div>
            {children}
        </div>
    );
}
