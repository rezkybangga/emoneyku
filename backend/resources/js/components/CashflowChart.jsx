import { formatIDR } from '@/lib/utils';

export function CashflowChart({ data = [] }) {
    if (!data.length) {
        return (
            <div className="flex h-56 items-center justify-center rounded-xl border border-dashed bg-slate-50/70 text-sm text-muted-foreground">
                Belum ada data arus kas pada periode ini.
            </div>
        );
    }

    const maxVal = Math.max(
        1,
        ...data.flatMap((d) => [Number(d.income || 0), Number(d.expense || 0)])
    );

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-end gap-4 text-xs font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                    Pemasukan
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
                    Pengeluaran
                </span>
            </div>

            <div className="overflow-x-auto pb-2">
                <div
                    className="flex h-52 items-end gap-2 sm:gap-3 min-w-full"
                    style={{ minWidth: data.length > 10 ? `${data.length * 46}px` : '100%' }}
                >
                    {data.map((item) => {
                        const incHeight = Math.max(4, Math.round((item.income / maxVal) * 168));
                        const expHeight = Math.max(4, Math.round((item.expense / maxVal) * 168));
                        const shortDate = item.date?.slice(5) || item.date;

                        return (
                            <div
                                key={item.date}
                                className="group relative flex flex-1 flex-col items-center gap-1.5 min-w-[36px]"
                            >
                                {/* Tooltip on hover */}
                                <div className="pointer-events-none absolute -top-2 z-10 hidden -translate-y-full rounded-lg border bg-slate-900 px-2.5 py-1.5 text-[11px] text-white shadow-lg group-hover:block whitespace-nowrap tabular-nums">
                                    <p className="font-semibold text-slate-200">{item.date}</p>
                                    <p className="text-emerald-300">Masuk: {formatIDR(item.income)}</p>
                                    <p className="text-rose-300">Keluar: {formatIDR(item.expense)}</p>
                                </div>

                                <div className="flex h-44 w-full items-end justify-center gap-1 border-b border-slate-200 pb-1">
                                    <div
                                        className="w-2.5 sm:w-3.5 rounded-t bg-emerald-500/90 transition-all group-hover:bg-emerald-600"
                                        style={{ height: `${item.income > 0 ? incHeight : 2}px` }}
                                    />
                                    <div
                                        className="w-2.5 sm:w-3.5 rounded-t bg-rose-500/90 transition-all group-hover:bg-rose-600"
                                        style={{ height: `${item.expense > 0 ? expHeight : 2}px` }}
                                    />
                                </div>

                                <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                                    {shortDate}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
