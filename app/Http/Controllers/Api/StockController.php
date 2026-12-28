<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\BranchStockBalance;
use App\Models\Product;
use App\Models\StockMovement;
use App\Support\BranchStock;
use App\Support\TenantScope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class StockController extends Controller
{
    public function balances(Request $request): JsonResponse
    {
        $user = $request->user();
        $branchId = $this->resolveOptionalBranchId($request);

        $query = BranchStockBalance::query()
            ->with([
                'branch:id,code,name,business_id',
                'product:id,business_id,category_id,sku,name,price,min_stock,is_active',
                'product.category:id,name',
            ])
            ->whereHas('product', function ($productQuery) use ($user, $request): void {
                if ($user->role !== 'admin') {
                    $productQuery->where('business_id', $user->business_id);
                }

                if ($search = $request->string('search')->trim()->toString()) {
                    $productQuery->where(function ($subQuery) use ($search): void {
                        $subQuery->where('name', 'like', "%{$search}%")
                            ->orWhere('sku', 'like', "%{$search}%");
                    });
                }
            })
            ->whereHas('branch', function ($branchQuery) use ($user, $branchId): void {
                if ($user->role !== 'admin') {
                    $branchQuery->where('business_id', $user->business_id);
                }

                if ($branchId !== null) {
                    $branchQuery->whereKey($branchId);
                }
            });

        if ($request->boolean('low_stock')) {
            $query->whereColumn('quantity', '<=', 'min_stock');
        }

        $balances = $query
            ->orderByRaw('quantity <= min_stock DESC')
            ->orderBy('quantity')
            ->get()
            ->map(fn (BranchStockBalance $bp): array => [
                'id' => $bp->id,
                'branch_id' => $bp->branch_id,
                'product_id' => $bp->product_id,
                'stock' => (int) $bp->quantity,
                'min_stock' => (int) $bp->min_stock,
                'is_low_stock' => (int) $bp->quantity <= (int) $bp->min_stock,
                'branch' => $bp->branch,
                'product' => $bp->product,
                'updated_at' => $bp->updated_at,
            ]);

        return response()->json(['data' => $balances]);
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $branchId = $this->resolveOptionalBranchId($request);

        $query = TenantScope::apply(StockMovement::query(), $user, 'branch_id')
            ->with(['product.category', 'branch', 'user']);

        if ($branchId !== null && in_array($user->role, ['admin', 'owner'], true)) {
            $query->where('branch_id', $branchId);
        }

        if ($request->filled('product_id')) {
            $query->where('product_id', $request->integer('product_id'));
        }

        $stocks = $query->latest()->get();

        return response()->json(['data' => $stocks]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $requestedBranchId = $request->filled('branch_id') ? $request->integer('branch_id') : null;
        $branch = BranchStock::resolveBranch($user, $requestedBranchId);

        $validated = $request->validate([
            'branch_id' => ['sometimes', 'nullable', 'exists:branches,id'],
            'product_id' => [
                'required',
                Rule::exists('products', 'id')
                    ->where(fn ($query) => $query
                        ->where('business_id', $branch->business_id)
                        ->whereNull('deleted_at')),
            ],
            'type' => ['required', Rule::in(['in', 'out', 'adjustment'])],
            'quantity' => ['required', 'integer'],
            'min_stock' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:255'],
        ]);

        $type = $validated['type'] ?? null;
        $rawQty = (int) $validated['quantity'];

        if (in_array($type, ['in', 'out'], true) && $rawQty < 1) {
            throw ValidationException::withMessages([
                'quantity' => ['Jumlah tambah/kurangi stok minimal 1.'],
            ]);
        }

        if ($type === 'adjustment' && $rawQty < 0) {
            throw ValidationException::withMessages([
                'quantity' => ['Stok akhir tidak boleh negatif.'],
            ]);
        }

        if ($type === null && $rawQty === 0) {
            throw ValidationException::withMessages([
                'quantity' => ['Perubahan stok tidak boleh 0.'],
            ]);
        }

        $result = DB::transaction(function () use ($validated, $branch, $user, $type, $rawQty): array {
            $product = Product::query()
                ->whereKey($validated['product_id'])
                ->where('business_id', $branch->business_id)
                ->firstOrFail();

            $balance = BranchStock::lockRecord($branch, $product);
            $minStock = array_key_exists('min_stock', $validated) && $validated['min_stock'] !== null
                ? (int) $validated['min_stock']
                : null;

            if ($type === 'in') {
                $delta = $rawQty;
                $movementType = 'in';
            } elseif ($type === 'out') {
                $delta = -$rawQty;
                $movementType = 'out';
            } elseif ($type === 'adjustment') {
                $delta = $rawQty - (int) $balance->quantity;
                $movementType = 'adjustment';

                if ($delta === 0) {
                    if ($minStock !== null) {
                        $balance->update(['min_stock' => $minStock]);

                        return [
                            'stock' => null,
                            'branch_product' => $balance->fresh(['branch:id,code,name', 'product:id,sku,name,min_stock']),
                        ];
                    }

                    throw ValidationException::withMessages([
                        'quantity' => ['Stok baru sama dengan stok saat ini.'],
                    ]);
                }
            } else {
                $delta = $rawQty;
                $movementType = $delta > 0 ? 'in' : 'out';
            }

            $stock = BranchStock::adjust(
                $branch,
                $product,
                $delta,
                $user->id,
                $movementType,
                $validated['notes'] ?? null,
                $minStock,
            );

            return [
                'stock' => $stock->load(['product.category', 'branch', 'user']),
                'branch_product' => $balance->fresh(['branch:id,code,name', 'product:id,sku,name,min_stock']),
            ];
        });

        if ($result['stock'] === null) {
            return response()->json([
                'message' => 'Stok minimum cabang berhasil diperbarui.',
                'data' => $result['branch_product'],
                'branch_product' => $result['branch_product'],
            ]);
        }

        return response()->json([
            'message' => 'Pergerakan stok berhasil dicatat.',
            'data' => $result['stock'],
            'branch_product' => $result['branch_product'],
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
            'notes' => ['sometimes', 'nullable', 'string', 'max:255'],
        ]);

        $stock = DB::transaction(function () use ($stock, $validated): StockMovement {
            $branch = Branch::query()->whereKey($stock->branch_id)->firstOrFail();
            $product = Product::query()->whereKey($stock->product_id)->firstOrFail();
            $balance = BranchStock::lockRecord($branch, $product);

            $newStock = (int) $balance->quantity - (int) $stock->quantity + (int) $validated['quantity'];

            if ($newStock < 0) {
                abort(422, "Stok {$product->name} di cabang {$branch->name} tidak mencukupi.");
            }

            $stockBefore = (int) $stock->stock_before;
            $stock->update([
                'quantity' => (int) $validated['quantity'],
                'stock_before' => $stockBefore,
                'stock_after' => $stockBefore + (int) $validated['quantity'],
                'notes' => array_key_exists('notes', $validated) ? $validated['notes'] : $stock->notes,
            ]);
            $balance->update(['quantity' => $newStock]);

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
            $branch = Branch::query()->whereKey($stock->branch_id)->firstOrFail();
            $product = Product::query()->whereKey($stock->product_id)->firstOrFail();
            $balance = BranchStock::lockRecord($branch, $product);

            $newStock = (int) $balance->quantity - (int) $stock->quantity;

            if ($newStock < 0) {
                abort(422, 'Stok tidak dapat dikurangi karena sudah dipakai transaksi lain.');
            }

            $balance->update(['quantity' => $newStock]);
            $stock->delete();
        });

        return response()->json(['message' => 'Pergerakan stok berhasil dihapus.']);
    }

    private function resolveOptionalBranchId(Request $request): ?int
    {
        $user = $request->user();

        if (in_array($user->role, ['manager', 'staff'], true)) {
            return $user->branch_id ? (int) $user->branch_id : null;
        }

        if (! $request->filled('branch_id')) {
            return null;
        }

        $query = Branch::query()->whereKey($request->integer('branch_id'));

        if ($user->role !== 'admin') {
            $query->where('business_id', $user->business_id);
        }

        return (int) $query->firstOrFail()->id;
    }

    private function findStock(Request $request, string $stock): StockMovement
    {
        return TenantScope::apply(
            StockMovement::query(),
            $request->user(),
            'branch_id',
        )
            ->whereKey($stock)
            ->firstOrFail();
    }
}
