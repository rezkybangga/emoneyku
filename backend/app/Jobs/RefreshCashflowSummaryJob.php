<?php

namespace App\Jobs;

use App\Services\CashflowAnalyticsService;
use Carbon\Carbon;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class RefreshCashflowSummaryJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public readonly int $userId,
    ) {
    }

    public function handle(CashflowAnalyticsService $analytics): void
    {
        $analytics->invalidateUserCache($this->userId);

        $now = Carbon::now('Asia/Jakarta');
        $analytics->getCashflowReport(
            $this->userId,
            $now->copy()->startOfMonth()->toDateString(),
            $now->copy()->endOfMonth()->toDateString(),
        );
    }
}
