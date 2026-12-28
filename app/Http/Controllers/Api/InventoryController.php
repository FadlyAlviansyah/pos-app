<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BranchStockBalance;
use App\Models\Product;
use App\Models\StockMovement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class InventoryController extends Controller
{
    /**
     * List products with current stock status and low-stock filtering.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Product::query()
            ->where('business_id', $request->user()?->business_id)
            ->with('category:id,name')
            ->orderByRaw('stock <= min_stock DESC')
            ->orderBy('stock');

        // if ($search = $request->string('search')->trim()->toString()) {
        //     $query->where(function ($subQuery) use ($search): void {
        //         $subQuery->where('name', 'like', "%{$search}%")
        //             ->orWhere('sku', 'like', "%{$search}%");
        //     });
        // }

        if ($request->boolean('low_stock')) {
            $query->whereColumn('stock', '<=', 'min_stock');
        }

        return response()->json(['data' => $query]);
    }

    /**
     * List stock movement audit history.
     */
    public function movements(Request $request): JsonResponse
    {
        $query = StockMovement::query()
            ->with(['product:id,sku,name', 'user:id,name'])
            ->latest();

        if ($request->filled('product_id')) {
            $query->where('product_id', $request->integer('product_id'));
        }

        $perPage = min(max($request->integer('per_page', 30), 1), 100);

        return response()->json($query->paginate($perPage));
    }

    /**
     * Record stock in, stock out, or direct stock adjustment for a product.
     */
    public function storeAdjustment(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'exists:products,id'],
            'type' => ['required', Rule::in(['in', 'out', 'adjustment'])],
            'quantity' => ['required', 'integer', 'min:0'],
        ]);

        if ($validated['type'] !== 'adjustment' && $validated['quantity'] < 1) {
            throw ValidationException::withMessages([
                'quantity' => ['Jumlah stok masuk/keluar minimal 1.'],
            ]);
        }

        $movement = DB::transaction(function () use ($validated, $request): StockMovement {
            $product = Product::query()->lockForUpdate()->findOrFail($validated['product_id']);
            $branchId = $request->user()?->branch_id;

            if (! $branchId) {
                throw ValidationException::withMessages([
                    'branch_id' => ['Pengguna harus terhubung ke cabang untuk mencatat stok.'],
                ]);
            }

            $balance = BranchStockBalance::query()
                ->where('branch_id', $branchId)
                ->where('product_id', $product->id)
                ->lockForUpdate()
                ->firstOrFail();
            $stockBefore = (int) $balance->quantity;

            if ($validated['type'] === 'in') {
                $stockAfter = $stockBefore + $validated['quantity'];
                $movedQty = $validated['quantity'];
            } elseif ($validated['type'] === 'out') {
                if ($stockBefore < $validated['quantity']) {
                    throw ValidationException::withMessages([
                        'quantity' => ["Stok {$product->name} tidak mencukupi (tersisa {$stockBefore})."],
                    ]);
                }
                $stockAfter = $stockBefore - $validated['quantity'];
                $movedQty = $validated['quantity'];
            } else {
                $stockAfter = $validated['quantity'];
                $movedQty = abs($stockAfter - $stockBefore);
            }

            $balance->update(['quantity' => $stockAfter]);

            return StockMovement::create([
                'product_id' => $product->id,
                'business_id' => $product->business_id,
                'branch_id' => $branchId,
                'user_id' => $request->user()?->id,
                'quantity' => $movedQty,
                'stock_before' => $stockBefore,
                'stock_after' => $stockAfter,
            ]);
        });

        return response()->json([
            'message' => 'Stok berhasil diperbarui.',
            'data' => $movement->load(['product:id,sku,name,min_stock', 'user:id,name']),
        ], 201);
    }
}
