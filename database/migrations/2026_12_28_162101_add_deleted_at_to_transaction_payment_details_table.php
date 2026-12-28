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
        if (! Schema::hasColumn('transaction_payment_details', 'deleted_at')) {
            Schema::table('transaction_payment_details', function (Blueprint $table) {
                $table->softDeletes();
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasColumn('transaction_payment_details', 'deleted_at')) {
            Schema::table('transaction_payment_details', function (Blueprint $table) {
                $table->dropSoftDeletes();
            });
        }
    }
};
