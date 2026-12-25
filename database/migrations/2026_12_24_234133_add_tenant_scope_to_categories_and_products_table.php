<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('categories', function (Blueprint $table): void {
            $table->dropUnique(['slug']);
            $table->foreignId('business_id')
                ->nullable()
                ->after('id')
                ->constrained()
                ->cascadeOnDelete();
            $table->unique(['business_id', 'slug']);
        });

        Schema::table('products', function (Blueprint $table): void {
            $table->dropUnique(['sku']);
            $table->foreignId('business_id')
                ->nullable()
                ->after('id')
                ->constrained()
                ->cascadeOnDelete();
            $table->foreignId('branch_id')
                ->nullable()
                ->after('business_id')
                ->constrained()
                ->cascadeOnDelete();
            $table->unique(['business_id', 'branch_id', 'sku']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('products', function (Blueprint $table): void {
            $table->dropForeign(['branch_id']);
            $table->dropForeign(['business_id']);
        });

        Schema::table('products', function (Blueprint $table): void {
            $table->dropUnique(['business_id', 'branch_id', 'sku']);
            $table->dropColumn(['branch_id', 'business_id']);
        });

        Schema::table('products', function (Blueprint $table): void {
            $table->unique(['sku']);
        });

        Schema::table('categories', function (Blueprint $table): void {
            $table->dropForeign(['business_id']);
        });

        Schema::table('categories', function (Blueprint $table): void {
            $table->dropUnique(['business_id', 'slug']);
            $table->dropColumn('business_id');
        });

        Schema::table('categories', function (Blueprint $table): void {
            $table->unique(['slug']);
        });
    }
};
