<?php

namespace App\Http\Controllers;

use App\Exceptions\LedgerEngineException;
use App\Http\Requests\StoreTransactionRequest;
use App\Jobs\RefreshCashflowSummaryJob;
use App\Models\Account;
use App\Models\Category;
use App\Models\Transaction;
use App\Services\CashflowAnalyticsService;
use App\Services\LedgerEngineClient;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class TransactionController extends Controller
{
    public function index(Request $request): Response
    {
        $userId = $request->user()->id;

        $filters = [
            'type' => $request->string('type')->toString() ?: 'all',
            'account_id' => $request->string('account_id')->toString() ?: 'all',
            'search' => trim($request->string('search')->toString()),
            'start_date' => $request->string('start_date')->toString(),
            'end_date' => $request->string('end_date')->toString(),
        ];

        $query = Transaction::query()
            ->with([
                'account:id,name,type,color',
                'toAccount:id,name,type,color',
                'category:id,name,type,color,icon',
            ])
            ->where('user_id', $userId);

        if ($filters['type'] !== 'all') {
            $query->where('type', $filters['type']);
        }

        if ($filters['account_id'] !== 'all' && is_numeric($filters['account_id'])) {
            $accId = (int) $filters['account_id'];
            $query->where(function ($q) use ($accId) {
                $q->where('account_id', $accId)->orWhere('to_account_id', $accId);
            });
        }

        if ($filters['search'] !== '') {
            $term = '%'.mb_strtolower($filters['search']).'%';
            $query->where(function ($q) use ($term) {
                $q->whereRaw('LOWER(description) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(COALESCE(notes, \'\')) LIKE ?', [$term]);
            });
        }

        if ($filters['start_date'] !== '') {
            $query->where('transaction_date', '>=', $filters['start_date']);
        }

        if ($filters['end_date'] !== '') {
            $query->where('transaction_date', '<=', $filters['end_date']);
        }

        $transactions = $query
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->paginate(20)
            ->withQueryString();

        $accounts = Account::query()
            ->where('user_id', $userId)
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get(['id', 'name', 'type', 'balance', 'is_active', 'color']);

        $categories = Category::query()
            ->where('user_id', $userId)
            ->orderBy('type')
            ->orderBy('name')
            ->get(['id', 'name', 'type', 'icon', 'color']);

        return Inertia::render('Transactions/Index', [
            'transactions' => $transactions,
            'accounts' => $accounts,
            'categories' => $categories,
            'filters' => $filters,
        ]);
    }

    public function store(
        StoreTransactionRequest $request,
        LedgerEngineClient $ledgerClient,
        CashflowAnalyticsService $analytics
    ): RedirectResponse {
        $userId = $request->user()->id;
        $validated = $request->validated();

        $account = Account::query()
            ->where('id', $validated['account_id'])
            ->where('user_id', $userId)
            ->first();

        if (! $account) {
            return back()->withErrors(['account_id' => 'Rekening tidak ditemukan.']);
        }

        if (($validated['type'] ?? '') === 'transfer') {
            $toAccount = Account::query()
                ->where('id', $validated['to_account_id'] ?? 0)
                ->where('user_id', $userId)
                ->first();

            if (! $toAccount) {
                return back()->withErrors(['to_account_id' => 'Rekening tujuan tidak ditemukan.']);
            }
        }

        if (! empty($validated['category_id'])) {
            $category = Category::query()
                ->where('id', $validated['category_id'])
                ->where('user_id', $userId)
                ->first();

            if (! $category || $category->type !== $validated['type']) {
                return back()->withErrors(['category_id' => 'Kategori tidak sesuai dengan tipe transaksi.']);
            }
        }

        $idempotencyKey = $validated['idempotency_key'] ?? Str::uuid()->toString();

        try {
            $ledgerClient->recordTransaction([
                'user_id' => $userId,
                'account_id' => (int) $validated['account_id'],
                'to_account_id' => isset($validated['to_account_id']) ? (int) $validated['to_account_id'] : null,
                'category_id' => isset($validated['category_id']) ? (int) $validated['category_id'] : null,
                'type' => $validated['type'],
                'amount' => (int) $validated['amount'],
                'description' => trim($validated['description']),
                'notes' => $validated['notes'] ?? null,
                'transaction_date' => $validated['transaction_date'],
                'idempotency_key' => $idempotencyKey,
            ]);
        } catch (LedgerEngineException $e) {
            return back()
                ->withErrors(['amount' => $e->getMessage()])
                ->with('error', $e->getMessage());
        }

        $analytics->invalidateUserCache($userId);
        RefreshCashflowSummaryJob::dispatch($userId);

        $label = match ($validated['type']) {
            'income' => 'Pemasukan',
            'expense' => 'Pengeluaran',
            'transfer' => 'Transfer antar rekening',
            default => 'Transaksi',
        };

        return back()->with('success', "{$label} berhasil dicatat dan saldo diperbarui secara atomik.");
    }

    public function reverse(
        Request $request,
        Transaction $transaction,
        LedgerEngineClient $ledgerClient,
        CashflowAnalyticsService $analytics
    ): RedirectResponse {
        $userId = $request->user()->id;

        if ($transaction->user_id !== $userId) {
            abort(403);
        }

        $reason = trim($request->string('reason')->toString());

        try {
            $ledgerClient->reverseTransaction($transaction->id, $userId, $reason ?: null);
        } catch (LedgerEngineException $e) {
            return back()->with('error', $e->getMessage());
        }

        $analytics->invalidateUserCache($userId);
        RefreshCashflowSummaryJob::dispatch($userId);

        return back()->with('success', 'Transaksi berhasil dibatalkan (reversal) dan saldo telah dikembalikan.');
    }
}
