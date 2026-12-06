<?php

namespace Database\Seeders;

use App\Models\Account;
use App\Models\Category;
use App\Models\LedgerEntry;
use App\Models\Transaction;
use App\Models\User;
use App\Services\DefaultCategoryProvisioner;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (User::query()->where('email', 'demo@emoneyku.id')->exists()) {
            return;
        }

        DB::transaction(function () {
            $user = User::create([
                'name' => 'Akmal Pratama',
                'email' => 'demo@emoneyku.id',
                'password' => Hash::make('password123'),
            ]);

            DefaultCategoryProvisioner::provisionForUser($user->id);

            $bca = Account::create([
                'user_id' => $user->id,
                'name' => 'BCA Utama',
                'type' => 'bank',
                'institution' => 'Bank Central Asia',
                'account_number' => '8830-1122-90',
                'currency' => 'IDR',
                'balance' => 14250000,
                'is_active' => true,
                'color' => 'sky',
            ]);

            $gopay = Account::create([
                'user_id' => $user->id,
                'name' => 'GoPay Harian',
                'type' => 'ewallet',
                'institution' => 'GoPay',
                'account_number' => '0812-3456-7890',
                'currency' => 'IDR',
                'balance' => 1850000,
                'is_active' => true,
                'color' => 'emerald',
            ]);

            $cash = Account::create([
                'user_id' => $user->id,
                'name' => 'Dompet Tunai',
                'type' => 'cash',
                'institution' => 'Tunai',
                'account_number' => null,
                'currency' => 'IDR',
                'balance' => 650000,
                'is_active' => true,
                'color' => 'amber',
            ]);

            $categories = Category::query()->where('user_id', $user->id)->get()->keyBy('name');
            $today = Carbon::now('Asia/Jakarta');

            $seedTx = [
                [
                    'account' => $bca,
                    'category' => $categories->get('Gaji & Upah'),
                    'type' => 'income',
                    'amount' => 15000000,
                    'description' => 'Gaji Bulanan',
                    'date' => $today->copy()->startOfMonth()->addDays(1)->toDateString(),
                    'before' => 0,
                    'after' => 15000000,
                ],
                [
                    'account' => $gopay,
                    'category' => $categories->get('Usaha & Freelance'),
                    'type' => 'income',
                    'amount' => 2500000,
                    'description' => 'Pembayaran Proyek UI',
                    'date' => $today->copy()->startOfMonth()->addDays(3)->toDateString(),
                    'before' => 0,
                    'after' => 2500000,
                ],
                [
                    'account' => $bca,
                    'category' => $categories->get('Tagihan & Utilitas'),
                    'type' => 'expense',
                    'amount' => 750000,
                    'description' => 'Internet & Listrik Bulanan',
                    'date' => $today->copy()->startOfMonth()->addDays(4)->toDateString(),
                    'before' => 15000000,
                    'after' => 14250000,
                ],
                [
                    'account' => $gopay,
                    'category' => $categories->get('Makan & Minum'),
                    'type' => 'expense',
                    'amount' => 650000,
                    'description' => 'Belanja Makan & Kopi Mingguan',
                    'date' => $today->toDateString(),
                    'before' => 2500000,
                    'after' => 1850000,
                ],
                [
                    'account' => $cash,
                    'category' => $categories->get('Bonus & Hadiah'),
                    'type' => 'income',
                    'amount' => 650000,
                    'description' => 'Saldo Awal Tunai',
                    'date' => $today->copy()->startOfMonth()->toDateString(),
                    'before' => 0,
                    'after' => 650000,
                ],
            ];

            foreach ($seedTx as $item) {
                $tx = Transaction::create([
                    'user_id' => $user->id,
                    'account_id' => $item['account']->id,
                    'category_id' => $item['category']?->id,
                    'type' => $item['type'],
                    'amount' => $item['amount'],
                    'description' => $item['description'],
                    'transaction_date' => $item['date'],
                    'status' => 'posted',
                ]);

                LedgerEntry::create([
                    'user_id' => $user->id,
                    'transaction_id' => $tx->id,
                    'account_id' => $item['account']->id,
                    'direction' => $item['type'] === 'income' ? 'credit' : 'debit',
                    'amount' => $item['amount'],
                    'balance_before' => $item['before'],
                    'balance_after' => $item['after'],
                    'created_at' => now(),
                ]);
            }
        });
    }
}
