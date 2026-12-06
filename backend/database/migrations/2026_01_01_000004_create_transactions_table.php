<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('transactions')) {
            return;
        }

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
            $table->timestamps();

            $table->unique(['user_id', 'idempotency_key'], 'idx_transactions_user_idempotency');
            $table->index(['user_id', 'transaction_date', 'id'], 'idx_transactions_user_date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('transactions');
    }
};
