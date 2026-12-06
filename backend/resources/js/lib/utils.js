import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
    return twMerge(clsx(inputs));
}

export function formatIDR(amount, { withSign = false, compact = false } = {}) {
    const num = Number(amount || 0);
    const abs = Math.abs(num);

    if (compact && abs >= 1_000_000_000) {
        const sign = num < 0 ? '-' : withSign && num > 0 ? '+' : '';
        return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
    }
    if (compact && abs >= 1_000_000) {
        const sign = num < 0 ? '-' : withSign && num > 0 ? '+' : '';
        return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')} Jt`;
    }

    const formatted = new Intl.NumberFormat('id-ID', {
        maximumFractionDigits: 0,
    }).format(abs);

    if (num < 0) {
        return `-Rp ${formatted}`;
    }
    if (withSign && num > 0) {
        return `+Rp ${formatted}`;
    }
    return `Rp ${formatted}`;
}

export function formatDateID(dateStr) {
    if (!dateStr) return '-';
    const date = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(date.getTime())) return dateStr;
    return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    }).format(date);
}

export const ACCOUNT_TYPE_LABELS = {
    bank: 'Bank',
    ewallet: 'E-Wallet',
    cash: 'Tunai',
    card: 'Kartu',
    investment: 'Investasi',
};

export const TX_TYPE_LABELS = {
    income: 'Pemasukan',
    expense: 'Pengeluaran',
    transfer: 'Transfer',
    opening_balance: 'Saldo Awal',
    reversal: 'Reversal',
};

export const COLOR_SWATCHES = {
    emerald: {
        bg: 'bg-emerald-500',
        soft: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dot: 'bg-emerald-500',
    },
    teal: {
        bg: 'bg-teal-500',
        soft: 'bg-teal-50 text-teal-700 border-teal-200',
        dot: 'bg-teal-500',
    },
    sky: {
        bg: 'bg-sky-500',
        soft: 'bg-sky-50 text-sky-700 border-sky-200',
        dot: 'bg-sky-500',
    },
    indigo: {
        bg: 'bg-indigo-500',
        soft: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        dot: 'bg-indigo-500',
    },
    violet: {
        bg: 'bg-violet-500',
        soft: 'bg-violet-50 text-violet-700 border-violet-200',
        dot: 'bg-violet-500',
    },
    amber: {
        bg: 'bg-amber-500',
        soft: 'bg-amber-50 text-amber-800 border-amber-200',
        dot: 'bg-amber-500',
    },
    rose: {
        bg: 'bg-rose-500',
        soft: 'bg-rose-50 text-rose-700 border-rose-200',
        dot: 'bg-rose-500',
    },
    red: {
        bg: 'bg-red-500',
        soft: 'bg-red-50 text-red-700 border-red-200',
        dot: 'bg-red-500',
    },
    cyan: {
        bg: 'bg-cyan-500',
        soft: 'bg-cyan-50 text-cyan-700 border-cyan-200',
        dot: 'bg-cyan-500',
    },
    slate: {
        bg: 'bg-slate-500',
        soft: 'bg-slate-100 text-slate-700 border-slate-200',
        dot: 'bg-slate-500',
    },
};
