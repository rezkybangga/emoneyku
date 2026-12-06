<?php

namespace App\Services;

use App\Exceptions\LedgerEngineException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;

class LedgerEngineClient
{
    private function client(): PendingRequest
    {
        return Http::baseUrl(config('services.ledger_engine.url'))
            ->timeout(config('services.ledger_engine.timeout', 10))
            ->acceptJson()
            ->asJson()
            ->withHeaders([
                'X-Ledger-Secret' => config('services.ledger_engine.secret'),
            ]);
    }

    /**
     * @param  array{
     *   user_id: int,
     *   account_id: int,
     *   to_account_id?: int|null,
     *   category_id?: int|null,
     *   type: string,
     *   amount: int,
     *   description: string,
     *   notes?: string|null,
     *   transaction_date: string,
     *   idempotency_key?: string|null
     * }  $payload
     * @return array<string, mixed>
     */
    public function recordTransaction(array $payload): array
    {
        return $this->post('/api/v1/ledger/transactions', $payload);
    }

    /**
     * @param  array{
     *   user_id: int,
     *   account_id: int,
     *   amount: int,
     *   description?: string|null,
     *   transaction_date: string,
     *   idempotency_key?: string|null
     * }  $payload
     * @return array<string, mixed>
     */
    public function recordOpeningBalance(array $payload): array
    {
        return $this->post('/api/v1/ledger/opening-balance', $payload);
    }

    /**
     * @return array<string, mixed>
     */
    public function reverseTransaction(int $transactionId, int $userId, ?string $reason = null): array
    {
        return $this->post("/api/v1/ledger/transactions/{$transactionId}/reverse", [
            'user_id' => $userId,
            'reason' => $reason,
        ]);
    }

    public function isHealthy(): bool
    {
        try {
            $response = Http::baseUrl(config('services.ledger_engine.url'))
                ->timeout(2)
                ->get('/health');

            return $response->successful();
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function post(string $path, array $payload): array
    {
        try {
            $response = $this->client()->post($path, $payload);
        } catch (ConnectionException $e) {
            throw new LedgerEngineException(
                'Mesin transaksi (Rust Ledger Engine) tidak dapat dihubungi. Pastikan layanan ledger-engine sedang berjalan.',
                'LEDGER_UNAVAILABLE',
                503
            );
        }

        if ($response->successful()) {
            return $response->json() ?? [];
        }

        $body = $response->json();
        $message = is_array($body) && isset($body['message'])
            ? (string) $body['message']
            : 'Gagal memproses mutasi saldo pada mesin transaksi.';
        $code = is_array($body) && isset($body['code'])
            ? (string) $body['code']
            : 'LEDGER_ERROR';

        throw new LedgerEngineException($message, $code, $response->status());
    }
}
