<?php

namespace App\Http\Controllers;

use App\Exceptions\LedgerEngineException;
use App\Http\Requests\StoreAccountRequest;
use App\Http\Requests\UpdateAccountRequest;
use App\Jobs\RefreshCashflowSummaryJob;
use App\Models\Account;
use App\Models\Transaction;
use App\Services\CashflowAnalyticsService;
use App\Services\LedgerEngineClient;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class AccountController extends Controller
{
    public function index(Request $request): Response
    {
        $userId = $request->user()->id;

        $accounts = Account::query()
            ->where('user_id', $userId)
            ->orderByDesc('is_active')
            ->orderBy('id')
            ->get();

        return Inertia::render('Accounts/Index', [
            'accounts' => $accounts,
            'totalBalance' => (int) $accounts->where('is_active', true)->sum('balance'),
            'activeCount' => $accounts->where('is_active', true)->count(),
        ]);
    }

    public function store(
        StoreAccountRequest $request,
        LedgerEngineClient $ledgerClient,
        CashflowAnalyticsService $analytics
    ): RedirectResponse {
        $userId = $request->user()->id;
        $validated = $request->validated();
        $initialBalance = (int) ($validated['initial_balance'] ?? 0);

        $account = Account::create([
            'user_id' => $userId,
            'name' => $validated['name'],
            'type' => $validated['type'],
            'institution' => $validated['institution'] ?? null,
            'account_number' => $validated['account_number'] ?? null,
            'currency' => 'IDR',
            'balance' => 0,
            'is_active' => true,
            'color' => $validated['color'] ?? 'emerald',
        ]);

        if ($initialBalance > 0) {
            try {
                $ledgerClient->recordOpeningBalance([
                    'user_id' => $userId,
                    'account_id' => $account->id,
                    'amount' => $initialBalance,
                    'description' => "Saldo awal rekening {$account->name}",
                    'transaction_date' => Carbon::now('Asia/Jakarta')->toDateString(),
                    'idempotency_key' => 'opening-'.$account->id.'-'.Str::uuid()->toString(),
                ]);
            } catch (LedgerEngineException $e) {
                $account->delete();

                return back()->withErrors([
                    'initial_balance' => $e->getMessage(),
                ])->with('error', $e->getMessage());
            }
        }

        $analytics->invalidateUserCache($userId);
        RefreshCashflowSummaryJob::dispatch($userId);

        return back()->with('success', "Rekening '{$account->name}' berhasil ditambahkan.");
    }

    public function update(UpdateAccountRequest $request, Account $account, CashflowAnalyticsService $analytics): RedirectResponse
    {
        if ($account->user_id !== $request->user()->id) {
            abort(403);
        }

        $account->update($request->validated());
        $analytics->invalidateUserCache($request->user()->id);

        return back()->with('success', "Data rekening '{$account->name}' berhasil diperbarui.");
    }

    public function destroy(Request $request, Account $account, CashflowAnalyticsService $analytics): RedirectResponse
    {
        if ($account->user_id !== $request->user()->id) {
            abort(403);
        }

        $hasTransactions = Transaction::query()
            ->where('user_id', $request->user()->id)
            ->where(function ($q) use ($account) {
                $q->where('account_id', $account->id)
                    ->orWhere('to_account_id', $account->id);
            })
            ->exists();

        if ($hasTransactions || $account->balance > 0) {
            return back()->with('error', 'Rekening yang sudah memiliki riwayat transaksi atau saldo tidak dapat dihapus. Anda dapat menonaktifkannya.');
        }

        $name = $account->name;
        $account->delete();
        $analytics->invalidateUserCache($request->user()->id);

        return back()->with('success', "Rekening '{$name}' berhasil dihapus.");
    }
}
