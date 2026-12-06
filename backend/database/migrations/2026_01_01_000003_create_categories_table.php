<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('categories')) {
            return;
        }

        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 100);
            $table->string('type', 20); // income, expense
            $table->string('icon', 50)->default('wallet');
            $table->string('color', 32)->default('emerald');
            $table->string('description', 255)->nullable();
            $table->boolean('is_default')->default(false);
            $table->timestamps();

            $table->unique(['user_id', 'name', 'type'], 'uq_categories_user_name_type');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('categories');
    }
};
