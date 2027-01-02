import { useEffect, useMemo, useRef, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import writeXlsxFile from 'write-excel-file/browser';
import { toast } from 'sonner';
import 'react-day-picker/style.css';
import { Spinner } from './Loading';

function parseDateValue(value) {
    if (!value) return null;
    const raw = String(value).replace(' ', 'T').replace(/(\.\d+)?Z$/, '');
    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? null : date;
}

function formatIsoDate(date) {
    if (!date) return '';
    return format(date, 'yyyy-MM-dd');
}

function normalizeFileName(name, startDate, endDate) {
    const base = String(name || 'export')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'export';

    if (startDate && endDate) return `${base}_${startDate}_sd_${endDate}.xlsx`;
    if (startDate) return `${base}_mulai_${startDate}.xlsx`;
    if (endDate) return `${base}_sampai_${endDate}.xlsx`;
    return `${base}.xlsx`;
}

function toCell(value) {
    if (value === null || value === undefined || value === '') {
        return { value: '-', type: String };
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
        return { value, type: Number };
    }
    return { value: String(value), type: String };
}

/**
 * Inline date range picker (react-day-picker) beside a direct Export Excel (.xlsx) button.
 */
export default function ExportExcelButton({
    rows = [],
    columns = [],
    fileName = 'export',
    dateField = 'created_at',
    getDate,
    className = '',
}) {
    const [pickerOpen, setPickerOpen] = useState(false);
    const [range, setRange] = useState(undefined);
    const [exporting, setExporting] = useState(false);
    const containerRef = useRef(null);

    const startDate = formatIsoDate(range?.from);
    const endDate = formatIsoDate(range?.to);

    useEffect(() => {
        if (!pickerOpen) return undefined;

        const handleOutsideClick = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setPickerOpen(false);
            }
        };

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setPickerOpen(false);
            }
        };

        document.addEventListener('mousedown', handleOutsideClick);
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [pickerOpen]);

    const filteredRows = useMemo(() => {
        if (!range?.from && !range?.to) return rows;

        const start = range?.from
            ? new Date(range.from.getFullYear(), range.from.getMonth(), range.from.getDate(), 0, 0, 0)
            : null;
        const end = range?.to
            ? new Date(range.to.getFullYear(), range.to.getMonth(), range.to.getDate(), 23, 59, 59)
            : (start ? new Date(start.getFullYear(), start.getMonth(), start.getDate(), 23, 59, 59) : null);

        return rows.filter((row) => {
            const rawDate = getDate ? getDate(row) : row?.[dateField];
            const date = parseDateValue(rawDate);
            if (!date) return false;
            if (start && date < start) return false;
            if (end && date > end) return false;
            return true;
        });
    }, [rows, range, dateField, getDate]);

    const rangeLabel = useMemo(() => {
        if (range?.from && range?.to) {
            return `${format(range.from, 'dd MMM yyyy', { locale: idLocale })} - ${format(range.to, 'dd MMM yyyy', { locale: idLocale })}`;
        }
        if (range?.from) {
            return `${format(range.from, 'dd MMM yyyy', { locale: idLocale })} - ...`;
        }
        return 'Semua tanggal';
    }, [range]);

    async function handleExport() {
        if (filteredRows.length === 0) {
            toast.error('Tidak ada data pada rentang tanggal yang dipilih.');
            return;
        }

        setExporting(true);
        try {
            const headerRow = columns.map((col) => ({
                value: col.header,
                type: String,
                fontWeight: 'bold',
                backgroundColor: '#f1f5f9',
            }));

            const bodyRows = filteredRows.map((row) =>
                columns.map((col) => toCell(col.value(row))),
            );

            const sheetColumns = columns.map((col) => ({
                width: col.width || 20,
            }));

            const finalName = normalizeFileName(fileName, startDate, endDate || startDate);

            await writeXlsxFile([headerRow, ...bodyRows], {
                columns: sheetColumns,
            }).toFile(finalName);

            toast.success(`Berhasil mengekspor ${filteredRows.length} data ke ${finalName}.`);
        } catch (error) {
            toast.error(error?.message || 'Gagal mengekspor data ke Excel.');
        } finally {
            setExporting(false);
        }
    }

    return (
        <div ref={containerRef} className={`relative flex flex-wrap items-center gap-2 ${className}`}>
            <div className="relative">
                <button
                    type="button"
                    onClick={() => setPickerOpen((prev) => !prev)}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 transition cursor-pointer hover:bg-slate-50"
                >
                    <svg className="h-4 w-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                    <span className="whitespace-nowrap">{rangeLabel}</span>
                    {range?.from && (
                        <span
                            role="button"
                            tabIndex={0}
                            aria-label="Reset tanggal"
                            onClick={(event) => {
                                event.stopPropagation();
                                setRange(undefined);
                            }}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                    event.stopPropagation();
                                    setRange(undefined);
                                }
                            }}
                            className="ml-0.5 rounded px-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                            ×
                        </span>
                    )}
                </button>

                {pickerOpen && (
                    <div className="absolute right-0 z-50 mt-2 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                        <DayPicker
                            mode="range"
                            selected={range}
                            onSelect={setRange}
                            locale={idLocale}
                            numberOfMonths={1}
                        />
                        <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                            <span className="text-slate-500">
                                {filteredRows.length} data cocok
                            </span>
                            <div className="flex items-center gap-2">
                                {range?.from && (
                                    <button
                                        type="button"
                                        onClick={() => setRange(undefined)}
                                        className="font-medium text-slate-500 cursor-pointer hover:text-slate-800"
                                    >
                                        Reset
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setPickerOpen(false)}
                                    className="rounded-md bg-indigo-600 px-2.5 py-1 font-medium text-white cursor-pointer hover:bg-indigo-700"
                                >
                                    Terapkan
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <button
                type="button"
                disabled={exporting || filteredRows.length === 0}
                onClick={handleExport}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-medium text-emerald-700 transition cursor-pointer hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
                {exporting ? (
                    <Spinner size="sm" className="text-emerald-700" />
                ) : (
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                )}
                <span>{exporting ? 'Mengekspor...' : 'Export Excel'}</span>
            </button>
        </div>
    );
}
