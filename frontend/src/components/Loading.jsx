import { useIsFetching, useIsMutating } from '@tanstack/react-query';

const SPINNER_SIZES = {
    sm: 'h-4 w-4 border-2',
    md: 'h-6 w-6 border-2',
    lg: 'h-9 w-9 border-[3px]',
};

export function Spinner({ size = 'md', className = 'text-indigo-600' }) {
    return (
        <span
            role="status"
            aria-label="Memuat"
            className={`inline-block shrink-0 animate-spin rounded-full border-current border-t-transparent ${SPINNER_SIZES[size] || SPINNER_SIZES.md} ${className}`}
        />
    );
}

export function PageLoader({ label = 'Memuat data...', fullScreen = false }) {
    return (
        <div
            className={`flex flex-col items-center justify-center gap-3 text-sm text-slate-500 ${
                fullScreen ? 'min-h-screen bg-slate-50' : 'min-h-[260px] w-full py-12'
            }`}
        >
            <Spinner size="lg" />
            <span>{label}</span>
        </div>
    );
}

export function TableLoader({ label = 'Memuat data...' }) {
    return (
        <div className="flex items-center justify-center gap-2.5 px-5 py-12 text-sm text-slate-500">
            <Spinner size="sm" />
            <span>{label}</span>
        </div>
    );
}

export function TopProgressBar() {
    const isFetching = useIsFetching();
    const isMutating = useIsMutating();
    const active = isFetching > 0 || isMutating > 0;

    if (!active) return null;

    return (
        <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-0.5 overflow-hidden bg-indigo-100"
        >
            <div className="animate-top-loading h-full w-1/2 rounded-full bg-indigo-600" />
        </div>
    );
}
