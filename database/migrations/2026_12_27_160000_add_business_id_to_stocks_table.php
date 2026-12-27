<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('stocks', 'business_id')) {
            Schema::table('stocks', function (Blueprint $table): void {
                $table->foreignId('business_id')
                    ->nullable()
                    ->after('product_id')
                    ->constrained()
                    ->cascadeOnDelete();
            });
        }

        $orphanStockRows = DB::table('stocks')
            ->whereNull('business_id')
            ->get(['id', 'branch_id']);

        foreach ($orphanStockRows as $row) {
            $businessId = DB::table('branches')
                ->where('id', $row->branch_id)
                ->value('business_id');

            if ($businessId !== null) {
                DB::table('stocks')
                    ->where('id', $row->id)
                    ->update(['business_id' => $businessId]);
            }
        }

        $orphanBusinessId = DB::table('businesses')->orderBy('id')->value('id');

        if ($orphanBusinessId !== null) {
            DB::table('stocks')
                ->whereNull('stocks.business_id')
                ->update(['business_id' => $orphanBusinessId]);
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('stocks', 'business_id')) {
            Schema::table('stocks', function (Blueprint $table): void {
                $table->dropForeign(['business_id']);
                $table->dropColumn('business_id');
            });
        }
    }
};
