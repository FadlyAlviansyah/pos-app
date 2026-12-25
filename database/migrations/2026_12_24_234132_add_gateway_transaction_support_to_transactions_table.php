<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $legacyMigrationRan = DB::table('migrations')
            ->where('migration', '2026_12_24_220000_add_midtrans_fields_to_transactions_table')
            ->exists();

        if ($legacyMigrationRan) {
            return;
        }

        Schema::table('transactions', function (Blueprint $table): void {
            if (! Schema::hasColumn('transactions', 'stock_processed')) {
                $table->boolean('stock_processed')->default(false);
            }

            $table->string('payment_method', 32)->change();
            $table->string('status', 32)->default('pending')->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $legacyMigrationRan = DB::table('migrations')
            ->where('migration', '2026_12_24_220000_add_midtrans_fields_to_transactions_table')
            ->exists();

        if ($legacyMigrationRan) {
            return;
        }

        Schema::table('transactions', function (Blueprint $table): void {
            if (Schema::hasColumn('transactions', 'stock_processed')) {
                $table->dropColumn('stock_processed');
            }

            $table->enum('payment_method', ['cash', 'qris', 'transfer', 'debit'])->change();
            $table->enum('status', ['completed', 'cancelled'])->default('completed')->change();
        });
    }
};
