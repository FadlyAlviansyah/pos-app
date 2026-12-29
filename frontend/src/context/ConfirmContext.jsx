import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ConfirmContext = createContext(null);

const VARIANT_STYLES = {
    danger: {
        iconWrap: 'bg-rose-100 text-rose-600',
        confirmBtn: 'bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-500',
        icon: '!',
    },
    warning: {
        iconWrap: 'bg-amber-100 text-amber-600',
        confirmBtn: 'bg-amber-600 hover:bg-amber-700 focus-visible:ring-amber-500',
        icon: '!',
    },
    primary: {
        iconWrap: 'bg-indigo-100 text-indigo-600',
        confirmBtn: 'bg-indigo-600 hover:bg-indigo-700 focus-visible:ring-indigo-500',
        icon: '?',
    },
};

export function ConfirmProvider({ children }) {
    const [dialog, setDialog] = useState(null);
    const resolverRef = useRef(null);

    const close = useCallback((result) => {
        if (resolverRef.current) {
            resolverRef.current(result);
            resolverRef.current = null;
        }
        setDialog(null);
    }, []);

    const confirm = useCallback((options) => {
        const normalized = typeof options === 'string'
            ? { message: options }
            : (options || {});

        return new Promise((resolve) => {
            resolverRef.current = resolve;
            setDialog({
                title: normalized.title || 'Konfirmasi',
                message: normalized.message || 'Apakah Anda yakin ingin melanjutkan?',
                confirmText: normalized.confirmText || 'Ya, Lanjutkan',
                cancelText: normalized.cancelText || 'Batal',
                variant: normalized.variant || 'danger',
            });
        });
    }, []);

    useEffect(() => {
        if (!dialog) return undefined;
        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                close(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [dialog, close]);

    const style = dialog ? (VARIANT_STYLES[dialog.variant] || VARIANT_STYLES.danger) : null;

    return (
        <ConfirmContext.Provider value={confirm}>
            {children}
            {dialog && (
                <div
                    className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
                    onClick={() => close(false)}
                >
                    <div
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="confirm-dialog-title"
                        aria-describedby="confirm-dialog-desc"
                        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="flex items-start gap-4">
                            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-bold ${style.iconWrap}`}>
                                {style.icon}
                            </div>
                            <div className="min-w-0 flex-1">
                                <h3
                                    id="confirm-dialog-title"
                                    className="text-base font-semibold text-slate-900"
                                >
                                    {dialog.title}
                                </h3>
                                <p
                                    id="confirm-dialog-desc"
                                    className="mt-1 text-sm text-slate-600"
                                >
                                    {dialog.message}
                                </p>
                            </div>
                        </div>

                        <div className="mt-6 flex justify-end gap-2.5">
                            <button
                                type="button"
                                onClick={() => close(false)}
                                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition cursor-pointer hover:bg-slate-50"
                            >
                                {dialog.cancelText}
                            </button>
                            <button
                                type="button"
                                autoFocus
                                onClick={() => close(true)}
                                className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${style.confirmBtn}`}
                            >
                                {dialog.confirmText}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </ConfirmContext.Provider>
    );
}

export function useConfirm() {
    const context = useContext(ConfirmContext);
    if (!context) {
        throw new Error('useConfirm harus digunakan di dalam ConfirmProvider.');
    }
    return context;
}
