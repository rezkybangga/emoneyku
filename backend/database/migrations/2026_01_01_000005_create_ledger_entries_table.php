<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ledger_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('transaction_id')->constrained('transactions')->cascadeOnDelete();
            $table->foreignId('account_id')->constrained('accounts')->restrictOnDelete();
            $table->string('direction', 10); // debit, credit
            $table->bigInteger('amount');
            $table->bigInteger('balance_before');
            $table->bigInteger('balance_after');
            $table->timestampTz('created_at')->useCurrent();

            $table->index(['account_id', 'created_at', 'id'], 'idx_ledger_entries_account_created');
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement("ALTER TABLE ledger_entries ADD CONSTRAINT chk_ledger_direction CHECK (direction IN ('debit', 'credit'))");
            DB::statement("ALTER TABLE ledger_entries ADD CONSTRAINT chk_ledger_amount_positive CHECK (amount > 0)");
            DB::statement("ALTER TABLE ledger_entries ADD CONSTRAINT chk_ledger_balances_non_negative CHECK (balance_before >= 0 AND balance_after >= 0)");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('ledger_entries');
    }
};
