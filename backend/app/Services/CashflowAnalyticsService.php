<?php

namespace App\Services;

use App\Models\Account;
use App\Models\Transaction;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class CashflowAnalyticsService
{
    public function summaryCacheKey(int $userId, string $periodStart, string $periodEnd, ?int $accountId = null): string
    {
        return sprintf('cashflow:user:%d:%s:%s:acc:%s', $userId, $periodStart, $periodEnd, $accountId ?? 'all');
    }

    public function invalidateUserCache(int $userId): void
    {
        $now = Carbon::now('Asia/Jakarta');
        $currentMonthStart = $now->copy()->startOfMonth()->toDateString();
        $currentMonthEnd = $now->copy()->endOfMonth()->toDateString();

        Cache::forget($this->summaryCacheKey($userId, $currentMonthStart, $currentMonthEnd, null));
        Cache::forget("dashboard:user:{$userId}");

        $accountIds = Account::query()->where('user_id', $userId)->pluck('id');
        foreach ($accountIds as $accId) {
            Cache::forget($this->summaryCacheKey($userId, $currentMonthStart, $currentMonthEnd, (int) $accId));
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function getCashflowReport(
        int $userId,
        string $startDate,
        string $endDate,
        ?int $accountId = null
    ): array {
        $cacheKey = $this->summaryCacheKey($userId, $startDate, $endDate, $accountId);

        return Cache::remember($cacheKey, now()->addMinutes(5), function () use ($userId, $startDate, $endDate, $accountId) {
            $baseQuery = Transaction::query()
                ->where('user_id', $userId)
                ->where('status', 'posted')
                ->whereIn('type', ['income', 'expense'])
                ->whereBetween('transaction_date', [$startDate, $endDate]);

            if ($accountId !== null) {
                $baseQuery->where('account_id', $accountId);
            }

            $totals = (clone $baseQuery)
                ->selectRaw("
                    COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS total_income,
                    COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS total_expense,
                    COUNT(*) AS transaction_count
                ")
                ->first();

            $totalIncome = (int) ($totals->total_income ?? 0);
            $totalExpense = (int) ($totals->total_expense ?? 0);
            $netCashflow = $totalIncome - $totalExpense;
            $savingsRate = $totalIncome > 0
                ? round(($netCashflow / $totalIncome) * 100, 1)
                : 0.0;

            $dailySeries = (clone $baseQuery)
                ->selectRaw("
                    DATE_FORMAT(transaction_date, '%Y-%m-%d') AS date,
                    COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
                    COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
                ")
                ->groupBy('transaction_date')
                ->orderBy('transaction_date')
                ->get()
                ->map(fn ($row) => [
                    'date' => $row->date,
                    'income' => (int) $row->income,
                    'expense' => (int) $row->expense,
                    'net' => (int) $row->income - (int) $row->expense,
                ])
                ->values();

            $categoryBreakdown = Transaction::query()
                ->leftJoin('categories', 'transactions.category_id', '=', 'categories.id')
                ->where('transactions.user_id', $userId)
                ->where('transactions.status', 'posted')
                ->whereIn('transactions.type', ['income', 'expense'])
                ->whereBetween('transactions.transaction_date', [$startDate, $endDate])
                ->when($accountId !== null, fn ($q) => $q->where('transactions.account_id', $accountId))
                ->selectRaw("
                    COALESCE(categories.id, 0) AS category_id,
                    COALESCE(categories.name, 'Tanpa Kategori') AS category_name,
                    COALESCE(categories.color, 'slate') AS color,
                    transactions.type AS type,
                    COALESCE(SUM(transactions.amount), 0) AS total_amount,
                    COUNT(transactions.id) AS total_count
                ")
                ->groupBy('categories.id', 'categories.name', 'categories.color', 'transactions.type')
                ->orderByDesc(DB::raw('SUM(transactions.amount)'))
                ->get()
                ->map(fn ($row) => [
                    'category_id' => (int) $row->category_id,
                    'category_name' => $row->category_name,
                    'color' => $row->color,
                    'type' => $row->type,
                    'total_amount' => (int) $row->total_amount,
                    'total_count' => (int) $row->total_count,
                ])
                ->values();

            $transferVolume = (int) Transaction::query()
                ->where('user_id', $userId)
                ->where('status', 'posted')
                ->where('type', 'transfer')
                ->whereBetween('transaction_date', [$startDate, $endDate])
                ->when($accountId !== null, fn ($q) => $q->where(function ($sub) use ($accountId) {
                    $sub->where('account_id', $accountId)->orWhere('to_account_id', $accountId);
                }))
                ->sum('amount');

            return [
                'summary' => [
                    'total_income' => $totalIncome,
                    'total_expense' => $totalExpense,
                    'net_cashflow' => $netCashflow,
                    'savings_rate' => $savingsRate,
                    'transfer_volume' => $transferVolume,
                    'transaction_count' => (int) ($totals->transaction_count ?? 0),
                ],
                'daily_series' => $dailySeries,
                'category_breakdown' => $categoryBreakdown,
            ];
        });
    }
}
