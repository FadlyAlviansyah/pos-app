<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Product;
use App\Models\Stock;
use App\Models\User;
use App\Support\TenantScope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class StockController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $stocks = TenantScope::apply(
            Stock::query(),
            $request->user(),
            'branch_id',
        )
            ->with(['product.category', 'branch', 'user'])
            ->latest()
            ->get();

        return response()->json(['data' => $stocks]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $branchId = in_array($user->role, ['manager', 'staff'], true)
            ? $user->branch_id
            : $request->integer('branch_id');

        if (! $branchId) {
            throw ValidationException::withMessages([
                'branch_id' => ['Cabang wajib dipilih.'],
            ]);
        }

        $branch = $this->findBranch($user, $branchId);

        $validated = $request->validate([
            'product_id' => [
                'required',
                Rule::exists('products', 'id')
                    ->where(fn ($query) => $query
                        ->where('business_id', $branch->business_id)
                        ->where('branch_id', $branch->id)
                        ->whereNull('deleted_at')),
            ],
            'quantity' => ['required', 'integer', 'not_in:0'],
        ]);

        $stock = DB::transaction(function () use ($validated, $request, $branch): Stock {
            $product = Product::whereKey($validated['product_id'])
                ->where('business_id', $branch->business_id)
                ->where('branch_id', $branch->id)
                ->lockForUpdate()
                ->firstOrFail();
            $stockBefore = $product->stock;
            $stockAfter = $stockBefore + $validated['quantity'];

            if ($stockAfter < 0) {
                abort(422, 'Stok produk tidak mencukupi.');
            }

            $product->update(['stock' => $stockAfter]);

            return Stock::create([
                ...$validated,
                'business_id' => $branch->business_id,
                'branch_id' => $branch->id,
                'user_id' => $request->user()->id,
                'stock_before' => $stockBefore,
                'stock_after' => $stockAfter,
            ]);
        });

        return response()->json([
            'message' => 'Pergerakan stok berhasil dicatat.',
            'data' => $stock->load(['product.category', 'branch', 'user']),
        ], 201);
    }

    public function show(Request $request, string $stock): JsonResponse
    {
        $stock = $this->findStock($request, $stock);

        return response()->json(['data' => $stock->load(['product.category', 'branch', 'user'])]);
    }

    public function update(Request $request, string $stock): JsonResponse
    {
        $stock = $this->findStock($request, $stock);

        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'not_in:0'],
        ]);

        $stock = DB::transaction(function () use ($stock, $validated): Stock {
            $product = Product::whereKey($stock->product_id)
                ->where('business_id', $stock->business_id)
                ->where('branch_id', $stock->branch_id)
                ->lockForUpdate()
                ->firstOrFail();
            $newStock = $product->stock - $stock->quantity + $validated['quantity'];

            if ($newStock < 0) {
                abort(422, 'Stok produk tidak mencukupi.');
            }

            $stockBefore = $stock->stock_before;
            $stock->update([
                'quantity' => $validated['quantity'],
                'stock_before' => $stockBefore,
                'stock_after' => $stockBefore + $validated['quantity'],
            ]);
            $product->update(['stock' => $newStock]);

            return $stock;
        });

        return response()->json([
            'message' => 'Pergerakan stok berhasil diperbarui.',
            'data' => $stock->load(['product.category', 'branch', 'user']),
        ]);
    }

    public function destroy(Request $request, string $stock): JsonResponse
    {
        $stock = $this->findStock($request, $stock);

        DB::transaction(function () use ($stock): void {
            $product = Product::whereKey($stock->product_id)
                ->where('business_id', $stock->business_id)
                ->where('branch_id', $stock->branch_id)
                ->lockForUpdate()
                ->firstOrFail();
            $newStock = $product->stock - $stock->quantity;

            if ($newStock < 0) {
                abort(422, 'Stok tidak dapat dikurangi karena sudah dipakai transaksi lain.');
            }

            $product->update(['stock' => $newStock]);
            $stock->delete();
        });

        return response()->json(['message' => 'Pergerakan stok berhasil dihapus.']);
    }

    private function findBranch(User $user, int $branchId): Branch
    {
        $query = Branch::query()->whereKey($branchId);

        if ($user->role !== 'admin') {
            $query->where('business_id', $user->business_id);
        }

        if (in_array($user->role, ['manager', 'staff'], true)) {
            $query->whereKey($user->branch_id);
        }

        return $query->firstOrFail();
    }

    private function findStock(Request $request, string $stock): Stock
    {
        return TenantScope::apply(
            Stock::query(),
            $request->user(),
            'branch_id',
        )
            ->whereKey($stock)
            ->firstOrFail();
    }
}
