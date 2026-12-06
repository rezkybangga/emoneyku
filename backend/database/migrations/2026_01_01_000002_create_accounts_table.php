<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('accounts')) {
            return;
        }

        Schema::create('accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 120);
            $table->string('type', 30); // bank, ewallet, cash, card, investment
            $table->string('institution', 100)->nullable();
            $table->string('account_number', 64)->nullable();
            $table->char('currency', 3)->default('IDR');
            $table->bigInteger('balance')->default(0);
            $table->boolean('is_active')->default(true);
            $table->string('color', 32)->default('emerald');
            $table->timestamps();

            $table->index(['user_id', 'is_active'], 'idx_accounts_user_active');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('accounts');
    }
};
