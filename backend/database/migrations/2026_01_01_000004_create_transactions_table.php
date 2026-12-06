<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('account_id')->constrained('accounts')->restrictOnDelete();
            $table->foreignId('to_account_id')->nullable()->constrained('accounts')->restrictOnDelete();
            $table->foreignId('category_id')->nullable()->constrained('categories')->nullOnDelete();
            $table->string('type', 30); // income, expense, transfer, opening_balance, reversal
            $table->bigInteger('amount');
            $table->string('description', 255);
            $table->text('notes')->nullable();
            $table->date('transaction_date');
            $table->string('status', 20)->default('posted'); // posted, reversed
            $table->foreignId('reversed_by_transaction_id')->nullable()->constrained('transactions')->nullOnDelete();
            $table->string('idempotency_key', 128)->nullable();
            $table->timestampsTz();

            $table->index(['user_id', 'transaction_date', 'id'], 'idx_transactions_user_date');
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement("ALTER TABLE transactions ADD CONSTRAINT chk_transactions_amount_positive CHECK (amount > 0)");
            DB::statement("ALTER TABLE transactions ADD CONSTRAINT chk_transactions_type CHECK (type IN ('income', 'expense', 'transfer', 'opening_balance', 'reversal'))");
            DB::statement("ALTER TABLE transactions ADD CONSTRAINT chk_transactions_status CHECK (status IN ('posted', 'reversed'))");
            DB::statement("CREATE UNIQUE INDEX idx_transactions_user_idempotency ON transactions(user_id, idempotency_key) WHERE idempotency_key IS NOT NULL");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('transactions');
    }
};
