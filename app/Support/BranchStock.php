<?php

namespace App\Support;

use App\Models\Branch;
use App\Models\BranchStockBalance;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\User;
use Illuminate\Validation\ValidationException;

class BranchStock
{
    /**
     * Resolve and authorize a branch for the authenticated user.
     */
    public static function resolveBranch(
        User $user,
        ?int $requestedBranchId,
        bool $required = true,
    ): ?Branch {
        if (in_array($user->role, ['manager', 'staff'], true)) {
            if (! $user->branch_id) {
                throw ValidationException::withMessages([
                    'branch_id' => ['Akun Anda belum terhubung ke cabang mana pun.'],
                ]);
            }

            if ($requestedBranchId !== null && $requestedBranchId !== (int) $user->branch_id) {
                abort(403, 'Akses ditolak. Anda hanya dapat mengelola stok cabang Anda sendiri.');
            }

            return Branch::query()
                ->where('business_id', $user->business_id)
                ->whereKey($user->branch_id)
                ->firstOrFail();
        }

        $branchId = $requestedBranchId ?: ($user->branch_id ? (int) $user->branch_id : null);

        if (! $branchId) {
            if ($required) {
                throw ValidationException::withMessages([
                    'branch_id' => ['Cabang wajib dipilih.'],
                ]);
            }

            return null;
        }

        $query = Branch::query()->whereKey($branchId);

        if ($user->role !== 'admin') {
            $query->where('business_id', $user->business_id);
        }

        return $query->firstOrFail();
    }

    /**
     * Ensure every product in the branch's business has a balance row.
     */
    public static function ensureForBranch(Branch $branch): void
    {
        if (! $branch->business_id) {
            return;
        }

        $products = Product::query()
            ->where('business_id', $branch->business_id)
            ->get(['id', 'min_stock']);

        foreach ($products as $product) {
            SoftDeleteAware::restoreOrCreate(
                BranchStockBalance::class,
                [
                    'branch_id' => $branch->id,
                    'product_id' => $product->id,
                ],
                [
                    'product_id' => $product->id,
                    'business_id' => $branch->business_id,
                    'branch_id' => $branch->id,
                    'quantity' => 0,
                    'min_stock' => $product->min_stock,
                ],
                false,
            );
        }
    }

    /**
     * Ensure every branch in the product's business has a balance row.
     */
    public static function ensureForProduct(Product $product): void
    {
        if (! $product->business_id) {
            return;
        }

        $branchIds = Branch::query()
            ->where('business_id', $product->business_id)
            ->pluck('id');

        foreach ($branchIds as $branchId) {
            SoftDeleteAware::restoreOrCreate(
                BranchStockBalance::class,
                [
                    'branch_id' => $branchId,
                    'product_id' => $product->id,
                ],
                [
                    'product_id' => $product->id,
                    'business_id' => $product->business_id,
                    'branch_id' => $branchId,
                    'quantity' => 0,
                    'min_stock' => $product->min_stock,
                ],
                false,
            );
        }
    }

    /**
     * Lock and return the stock balance record for a branch and product pair.
     */
    public static function lockRecord(Branch $branch, Product $product): BranchStockBalance
    {
        $record = SoftDeleteAware::restoreOrCreate(
            BranchStockBalance::class,
            [
                'branch_id' => $branch->id,
                'product_id' => $product->id,
            ],
            [
                'product_id' => $product->id,
                'business_id' => $branch->business_id,
                'branch_id' => $branch->id,
                'quantity' => 0,
                'min_stock' => $product->min_stock,
            ],
            false,
        );

        return BranchStockBalance::query()
            ->whereKey($record->id)
            ->lockForUpdate()
            ->firstOrFail();
    }

    /**
     * Apply a signed stock delta to a branch product and record an audit movement.
     */
    public static function adjust(
        Branch $branch,
        Product $product,
        int $delta,
        ?int $userId,
        string $type = 'manual',
        ?string $notes = null,
        ?int $minStock = null,
    ): StockMovement {
        $balance = self::lockRecord($branch, $product);
        $stockBefore = (int) $balance->quantity;
        $stockAfter = $stockBefore + $delta;

        if ($stockAfter < 0) {
            abort(
                422,
                "Stok {$product->name} di cabang {$branch->name} tidak mencukupi (tersisa {$stockBefore}).",
            );
        }

        $updates = ['quantity' => $stockAfter];
        if ($minStock !== null) {
            $updates['min_stock'] = $minStock;
        }
        $balance->update($updates);

        return StockMovement::create([
            'product_id' => $product->id,
            'business_id' => $branch->business_id,
            'branch_id' => $branch->id,
            'user_id' => $userId,
            'type' => $type,
            'quantity' => $delta,
            'stock_before' => $stockBefore,
            'stock_after' => $stockAfter,
            'notes' => $notes,
        ]);
    }
}
