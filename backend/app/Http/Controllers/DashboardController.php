<?php

namespace App\Http\Controllers;

use App\Models\Account;
use App\Models\Category;
use App\Models\Transaction;
use App\Services\CashflowAnalyticsService;
use App\Services\LedgerEngineClient;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(
        Request $request,
        CashflowAnalyticsService $analytics,
        LedgerEngineClient $ledgerClient
    ): Response {
        $userId = $request->user()->id;
        $now = Carbon::now('Asia/Jakarta');
        $startDate = $now->copy()->startOfMonth()->toDateString();
        $endDate = $now->copy()->endOfMonth()->toDateString();

        $accounts = Account::query()
            ->where('user_id', $userId)
            ->orderByDesc('is_active')
            ->orderBy('id')
            ->get();

        $totalBalance = (int) $accounts->where('is_active', true)->sum('balance');

        $cashflow = $analytics->getCashflowReport($userId, $startDate, $endDate);

        $recentTransactions = Transaction::query()
            ->with(['account:id,name,type,color', 'toAccount:id,name,type,color', 'category:id,name,type,color,icon'])
            ->where('user_id', $userId)
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->limit(8)
            ->get();

        $categories = Category::query()
            ->where('user_id', $userId)
            ->orderBy('type')
            ->orderBy('name')
            ->get(['id', 'name', 'type', 'icon', 'color']);

        return Inertia::render('Dashboard', [
            'totalBalance' => $totalBalance,
            'accounts' => $accounts,
            'categories' => $categories,
            'cashflowSummary' => $cashflow['summary'],
            'dailySeries' => $cashflow['daily_series'],
            'categoryBreakdown' => $cashflow['category_breakdown'],
            'recentTransactions' => $recentTransactions,
            'currentMonthLabel' => $now->translatedFormat('F Y'),
            'ledgerOnline' => $ledgerClient->isHealthy(),
        ]);
    }
}
