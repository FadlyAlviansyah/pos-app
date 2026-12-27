<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('transactions', function (Blueprint $table): void {
            if (! Schema::hasColumn('transactions', 'points_redeemed')) {
                $table->unsignedInteger('points_redeemed')->default(0)->after('discount');
            }
            if (! Schema::hasColumn('transactions', 'points_earned')) {
                $table->unsignedInteger('points_earned')->default(0)->after('points_redeemed');
            }
            if (! Schema::hasColumn('transactions', 'points_awarded')) {
                $table->boolean('points_awarded')->default(false)->after('points_earned');
            }
            if (! Schema::hasColumn('transactions', 'points_redeemed_refunded')) {
                $table->boolean('points_redeemed_refunded')->default(false)->after('points_awarded');
            }
        });
    }

    public function down(): void
    {
        Schema::table('transactions', function (Blueprint $table): void {
            $columns = array_filter([
                Schema::hasColumn('transactions', 'points_redeemed') ? 'points_redeemed' : null,
                Schema::hasColumn('transactions', 'points_earned') ? 'points_earned' : null,
                Schema::hasColumn('transactions', 'points_awarded') ? 'points_awarded' : null,
                Schema::hasColumn('transactions', 'points_redeemed_refunded') ? 'points_redeemed_refunded' : null,
            ]);

            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });
    }
};
