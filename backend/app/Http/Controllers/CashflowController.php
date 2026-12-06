<?php

namespace App\Http\Controllers;

use App\Models\Account;
use App\Services\CashflowAnalyticsService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CashflowController extends Controller
{
    public function index(Request $request, CashflowAnalyticsService $analytics): Response
    {
        $userId = $request->user()->id;
        $now = Carbon::now('Asia/Jakarta');

        $startDate = $request->string('start_date')->toString() ?: $now->copy()->startOfMonth()->toDateString();
        $endDate = $request->string('end_date')->toString() ?: $now->copy()->endOfMonth()->toDateString();
        $accountParam = $request->string('account_id')->toString();
        $accountId = is_numeric($accountParam) ? (int) $accountParam : null;

        $report = $analytics->getCashflowReport($userId, $startDate, $endDate, $accountId);

        $accounts = Account::query()
            ->where('user_id', $userId)
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get(['id', 'name', 'type', 'balance', 'is_active', 'color']);

        return Inertia::render('Cashflow/Index', [
            'filters' => [
                'start_date' => $startDate,
                'end_date' => $endDate,
                'account_id' => $accountParam ?: 'all',
            ],
            'accounts' => $accounts,
            'totalBalance' => (int) $accounts->where('is_active', true)->sum('balance'),
            'summary' => $report['summary'],
            'dailySeries' => $report['daily_series'],
            'categoryBreakdown' => $report['category_breakdown'],
        ]);
    }
}
