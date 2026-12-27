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
        Schema::create('branch_products', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('branch_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->integer('stock')->default(0);
            $table->integer('min_stock')->default(5);
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['branch_id', 'product_id']);
        });

        Schema::table('stocks', function (Blueprint $table): void {
            if (! Schema::hasColumn('stocks', 'type')) {
                $table->string('type', 32)->default('manual')->after('user_id');
            }

            if (! Schema::hasColumn('stocks', 'notes')) {
                $table->string('notes')->nullable()->after('stock_after');
            }
        });

        $this->migrateExistingStockToBranches();

        Schema::table('products', function (Blueprint $table): void {
            $table->dropForeign(['branch_id']);
            $table->dropForeign(['business_id']);
        });

        Schema::table('products', function (Blueprint $table): void {
            $table->dropUnique(['business_id', 'branch_id', 'sku']);
            $table->dropColumn(['branch_id', 'stock']);
        });

        Schema::table('products', function (Blueprint $table): void {
            $table->foreign('business_id')
                ->references('id')
                ->on('businesses')
                ->cascadeOnDelete();
            $table->unique(['business_id', 'sku']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('products', function (Blueprint $table): void {
            $table->dropForeign(['business_id']);
        });

        Schema::table('products', function (Blueprint $table): void {
            $table->dropUnique(['business_id', 'sku']);
            $table->foreignId('branch_id')
                ->nullable()
                ->after('business_id')
                ->constrained()
                ->cascadeOnDelete();
            $table->integer('stock')->default(0)->after('price');
        });

        Schema::table('products', function (Blueprint $table): void {
            $table->foreign('business_id')
                ->references('id')
                ->on('businesses')
                ->cascadeOnDelete();
            $table->unique(['business_id', 'branch_id', 'sku']);
        });

        $rows = DB::table('branch_products')
            ->select(
                'product_id',
                DB::raw('MIN(branch_id) as branch_id'),
                DB::raw('SUM(stock) as total_stock'),
            )
            ->groupBy('product_id')
            ->get();

        foreach ($rows as $row) {
            DB::table('products')
                ->where('id', $row->product_id)
                ->update([
                    'branch_id' => $row->branch_id,
                    'stock' => (int) $row->total_stock,
                ]);
        }

        Schema::table('stocks', function (Blueprint $table): void {
            $columnsToDrop = [];

            if (Schema::hasColumn('stocks', 'type')) {
                $columnsToDrop[] = 'type';
            }

            if (Schema::hasColumn('stocks', 'notes')) {
                $columnsToDrop[] = 'notes';
            }

            if ($columnsToDrop !== []) {
                $table->dropColumn($columnsToDrop);
            }
        });

        Schema::dropIfExists('branch_products');
    }

    /**
     * Copy existing product-level stock into branch_products and merge duplicate SKUs per business.
     */
    private function migrateExistingStockToBranches(): void
    {
        $now = now();
        $products = DB::table('products')
            ->orderBy('id')
            ->get(['id', 'business_id', 'branch_id', 'sku', 'stock', 'min_stock', 'deleted_at']);

        $branchesByBusiness = DB::table('branches')
            ->orderBy('id')
            ->get(['id', 'business_id'])
            ->groupBy('business_id');

        $canonicalByKey = [];

        foreach ($products as $product) {
            $businessBranches = $product->business_id !== null
                ? ($branchesByBusiness->get($product->business_id) ?? collect())
                : collect();

            $targetProductId = $product->id;

            if ($product->business_id !== null && $product->sku !== null) {
                $key = $product->business_id.'::'.$product->sku;

                if (isset($canonicalByKey[$key])) {
                    $targetProductId = $canonicalByKey[$key];
                } else {
                    $canonicalByKey[$key] = $product->id;
                }
            }

            if ($product->branch_id !== null && DB::table('branches')->where('id', $product->branch_id)->exists()) {
                $this->upsertBranchProduct(
                    (int) $product->branch_id,
                    (int) $targetProductId,
                    (int) $product->stock,
                    (int) $product->min_stock,
                    $now,
                );
            } elseif ($businessBranches->isNotEmpty()) {
                foreach ($businessBranches->values() as $index => $branch) {
                    $initialStock = $index === 0 ? (int) $product->stock : 0;
                    $this->upsertBranchProduct(
                        (int) $branch->id,
                        (int) $targetProductId,
                        $initialStock,
                        (int) $product->min_stock,
                        $now,
                    );
                }
            }

            foreach ($businessBranches as $branch) {
                $exists = DB::table('branch_products')
                    ->where('branch_id', $branch->id)
                    ->where('product_id', $targetProductId)
                    ->exists();

                if (! $exists) {
                    DB::table('branch_products')->insert([
                        'branch_id' => $branch->id,
                        'product_id' => $targetProductId,
                        'stock' => 0,
                        'min_stock' => (int) $product->min_stock,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }
            }

            if ($targetProductId !== $product->id) {
                DB::table('stocks')
                    ->where('product_id', $product->id)
                    ->update(['product_id' => $targetProductId]);

                DB::table('transaction_items')
                    ->where('product_id', $product->id)
                    ->update(['product_id' => $targetProductId]);

                DB::table('products')->where('id', $product->id)->delete();
            }
        }
    }

    /**
     * Insert or accumulate stock in branch_products.
     */
    private function upsertBranchProduct(
        int $branchId,
        int $productId,
        int $stock,
        int $minStock,
        mixed $now,
    ): void {
        $existing = DB::table('branch_products')
            ->where('branch_id', $branchId)
            ->where('product_id', $productId)
            ->first();

        if ($existing) {
            DB::table('branch_products')
                ->where('id', $existing->id)
                ->update([
                    'stock' => (int) $existing->stock + $stock,
                    'updated_at' => $now,
                ]);

            return;
        }

        DB::table('branch_products')->insert([
            'branch_id' => $branchId,
            'product_id' => $productId,
            'stock' => $stock,
            'min_stock' => $minStock,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }
};
