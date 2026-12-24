<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\Stock;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StockController extends Controller
{
    public function index(): JsonResponse
    {
        $stocks = Stock::with(['product.category', 'branch', 'user'])
            ->latest()
            ->get();

        return response()->json(['data' => $stocks]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'exists:products,id'],
            'branch_id' => ['required', 'exists:branches,id'],
            'quantity' => ['required', 'integer', 'not_in:0'],
        ]);

        $stock = DB::transaction(function () use ($validated, $request): Stock {
            $product = Product::whereKey($validated['product_id'])->lockForUpdate()->firstOrFail();
            $stockBefore = $product->stock;
            $stockAfter = $stockBefore + $validated['quantity'];

            if ($stockAfter < 0) {
                abort(422, 'Stok produk tidak mencukupi.');
            }

            $product->update(['stock' => $stockAfter]);

            return Stock::create([
                ...$validated,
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

    public function show(Stock $stock): JsonResponse
    {
        return response()->json(['data' => $stock->load(['product.category', 'branch', 'user'])]);
    }

    public function update(Request $request, Stock $stock): JsonResponse
    {
        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'not_in:0'],
        ]);

        $stock = DB::transaction(function () use ($stock, $validated): Stock {
            $product = Product::whereKey($stock->product_id)->lockForUpdate()->firstOrFail();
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

    public function destroy(Stock $stock): JsonResponse
    {
        DB::transaction(function () use ($stock): void {
            $product = Product::whereKey($stock->product_id)->lockForUpdate()->firstOrFail();
            $newStock = $product->stock - $stock->quantity;

            if ($newStock < 0) {
                abort(422, 'Stok tidak dapat dikurangi karena sudah dipakai transaksi lain.');
            }

            $product->update(['stock' => $newStock]);
            $stock->delete();
        });

        return response()->json(['message' => 'Pergerakan stok berhasil dihapus.']);
    }
}
