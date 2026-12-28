<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Product;
use App\Support\BranchStock;
use App\Support\SoftDeleteAware;
use App\Support\TenantScope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $branchId = $this->resolveFilterBranchId($request);
        $businessId = $request->user()->business_id;

        if ($branchId !== null) {
            $businessId = Branch::query()->whereKey($branchId)->value('business_id');
        }

        $query = Product::query();

        if ($businessId !== null) {
            $query->where('business_id', $businessId);
        }

        $products = $query
            ->with([
                'category',
                'stockBalances' => function ($query) use ($request, $branchId): void {

                    $query->with('branch:id,code,name,business_id')
                        ->whereHas('branch', function ($branchQuery) use ($request, $branchId): void {
                            if ($request->user()->role !== 'admin') {
                                $branchQuery->where('business_id', $request->user()->business_id);
                            }

                            if ($branchId !== null) {
                                $branchQuery->whereKey($branchId);
                            }
                        });
                },
            ])
            ->orderBy('name')
            ->get();

        return response()->json([
            'data' => $products
                ->map(fn (Product $product): array => $this->formatProduct($product, $branchId))
                ->all(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $businessId = $user->role === 'admin'
            ? $request->input('business_id')
            : $user->business_id;

        $validated = $request->validate([
            'business_id' => ['sometimes', 'nullable', 'exists:businesses,id'],
            'branch_id' => [
                'sometimes',
                'nullable',
                Rule::exists('branches', 'id')
                    ->where(fn ($query) => $query->where('business_id', $businessId)),
            ],
            'category_id' => [
                'nullable',
                Rule::exists('categories', 'id')
                    ->where(fn ($query) => $query->where('business_id', $businessId)),
            ],
            'sku' => [
                'required',
                'string',
                'max:255',
                Rule::unique('products', 'sku')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->whereNull('deleted_at')),
            ],
            'name' => ['required', 'string', 'max:255'],
            'price' => ['required', 'numeric', 'min:0'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'min_stock' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $targetBranch = null;
        if ($user->role === 'manager') {
            $targetBranch = BranchStock::resolveBranch($user, $request->filled('branch_id') ? $request->integer('branch_id') : null);
        } elseif ($request->filled('branch_id')) {
            $targetBranch = BranchStock::resolveBranch($user, $request->integer('branch_id'));
        }

        $productData = collect($validated)
            ->except(['branch_id', 'stock'])
            ->all();

        $product = DB::transaction(function () use ($businessId, $validated, $productData, $targetBranch, $user): Product {
            $product = SoftDeleteAware::restoreOrCreate(Product::class, [
                'business_id' => $businessId,
                'sku' => $validated['sku'],
            ], $productData);

            BranchStock::ensureForProduct($product);

            if ($targetBranch && array_key_exists('stock', $validated)) {
                $balance = BranchStock::lockRecord($targetBranch, $product);
                $delta = (int) $validated['stock'] - (int) $balance->quantity;

                if ($delta !== 0) {
                    BranchStock::adjust(
                        $targetBranch,
                        $product,
                        $delta,
                        $user->id,
                        $delta > 0 ? 'in' : 'adjustment',
                        'Stok awal produk',
                        isset($validated['min_stock']) ? (int) $validated['min_stock'] : null,
                    );
                } elseif (isset($validated['min_stock'])) {
                    $balance->update(['min_stock' => (int) $validated['min_stock']]);
                }
            }

            return $product;
        });

        $branchId = $this->resolveFilterBranchId($request) ?? $targetBranch?->id;

        return response()->json([
            'message' => 'Produk berhasil dibuat.',
            'data' => $this->loadFormattedProduct($product, $branchId, $user->role === 'admin' ? null : (int) $user->business_id),
        ], 201);
    }

    public function show(Request $request, string $product): JsonResponse
    {
        $user = $request->user();
        $product = $this->findProduct($request, $product);
        $branchId = $this->resolveFilterBranchId($request);

        return response()->json([
            'data' => $this->loadFormattedProduct($product, $branchId, $user->role === 'admin' ? null : (int) $user->business_id),
        ]);
    }

    public function update(Request $request, string $product): JsonResponse
    {
        $product = $this->findProduct($request, $product);
        $user = $request->user();
        $businessId = $user->role === 'admin'
            ? $request->input('business_id', $product->business_id)
            : $user->business_id;

        $validated = $request->validate([
            'business_id' => ['sometimes', 'nullable', 'exists:businesses,id'],
            'branch_id' => [
                'sometimes',
                'nullable',
                Rule::exists('branches', 'id')
                    ->where(fn ($query) => $query->where('business_id', $businessId)),
            ],
            'category_id' => [
                'nullable',
                Rule::exists('categories', 'id')
                    ->where(fn ($query) => $query->where('business_id', $businessId)),
            ],
            'sku' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                Rule::unique('products', 'sku')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->whereNull('deleted_at'))
                    ->ignore($product->id),
            ],
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'price' => ['sometimes', 'required', 'numeric', 'min:0'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'min_stock' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $targetBranch = null;
        if (array_key_exists('stock', $validated)) {
            if ($user->role === 'manager') {
                $targetBranch = BranchStock::resolveBranch($user, $request->filled('branch_id') ? $request->integer('branch_id') : null);
            } elseif ($request->filled('branch_id')) {
                $targetBranch = BranchStock::resolveBranch($user, $request->integer('branch_id'));
            }
        }

        $productData = collect($validated)
            ->except(['branch_id', 'stock'])
            ->all();

        DB::transaction(function () use ($product, $productData, $businessId, $validated, $targetBranch, $user): void {
            $product->update([
                ...$productData,
                'business_id' => $businessId,
            ]);

            BranchStock::ensureForProduct($product);

            if ($targetBranch && array_key_exists('stock', $validated)) {
                $balance = BranchStock::lockRecord($targetBranch, $product);
                $delta = (int) $validated['stock'] - (int) $balance->quantity;

                if ($delta !== 0) {
                    BranchStock::adjust(
                        $targetBranch,
                        $product,
                        $delta,
                        $user->id,
                        'adjustment',
                        'Penyesuaian dari halaman produk',
                        isset($validated['min_stock']) ? (int) $validated['min_stock'] : null,
                    );
                } elseif (isset($validated['min_stock'])) {
                    $balance->update(['min_stock' => (int) $validated['min_stock']]);
                }
            }
        });

        $branchId = $this->resolveFilterBranchId($request) ?? $targetBranch?->id;

        return response()->json([
            'message' => 'Produk berhasil diperbarui.',
            'data' => $this->loadFormattedProduct($product, $branchId, $user->role === 'admin' ? null : (int) $user->business_id),
        ]);
    }

    public function destroy(Request $request, string $product): JsonResponse
    {
        $product = $this->findProduct($request, $product);
        $product->delete();

        return response()->json(['message' => 'Produk berhasil dihapus.']);
    }

    private function findProduct(Request $request, string $product): Product
    {
        return TenantScope::apply(Product::query(), $request->user())
            ->whereKey($product)
            ->firstOrFail();
    }

    private function resolveFilterBranchId(Request $request): ?int
    {
        $user = $request->user();

        if (in_array($user->role, ['manager', 'staff'], true)) {
            return $user->branch_id ? (int) $user->branch_id : null;
        }

        if (! $request->filled('branch_id')) {
            return null;
        }

        $branchId = $request->integer('branch_id');
        $query = Branch::query()->whereKey($branchId);

        if ($user->role !== 'admin') {
            $query->where('business_id', $user->business_id);
        }

        return (int) $query->firstOrFail()->id;
    }

    /**
     * @return array<string, mixed>
     */
    private function loadFormattedProduct(Product $product, ?int $branchId, ?int $businessId): array
    {
        $product->load([
            'category',
            'stockBalances' => function ($query) use ($branchId, $businessId): void {
                $query->with('branch:id,code,name,business_id')
                    ->whereHas('branch', function ($branchQuery) use ($branchId, $businessId): void {
                        if ($businessId !== null) {
                            $branchQuery->where('business_id', $businessId);
                        }

                        if ($branchId !== null) {
                            $branchQuery->whereKey($branchId);
                        }
                    });
            },
        ]);

        return $this->formatProduct($product, $branchId);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatProduct(Product $product, ?int $branchId): array
    {
        $branchStocks = $product->stockBalances
            ->sortBy(fn ($bp): string => (string) ($bp->branch?->name ?? ''))
            ->values()
            ->map(fn ($bp): array => [
                'id' => $bp->id,
                'branch_id' => $bp->branch_id,
                'branch_code' => $bp->branch?->code,
                'branch_name' => $bp->branch?->name,
                'stock' => (int) $bp->quantity,
                'min_stock' => (int) $bp->min_stock,
            ])
            ->all();

        $totalStock = (int) $product->stockBalances->sum('quantity');
        $activeBranchRecord = $branchId !== null
            ? $product->stockBalances->firstWhere('branch_id', $branchId)
            : null;

        return [
            'id' => $product->id,
            'business_id' => $product->business_id,
            'category_id' => $product->category_id,
            'category' => $product->category,
            'sku' => $product->sku,
            'name' => $product->name,
            'price' => $product->price,
            'stock' => $branchId !== null ? (int) ($activeBranchRecord?->quantity ?? 0) : $totalStock,
            'total_stock' => $totalStock,
            'min_stock' => $branchId !== null
                ? (int) ($activeBranchRecord?->min_stock ?? $product->min_stock)
                : (int) $product->min_stock,
            'is_active' => $product->is_active,
            'active_branch_id' => $branchId,
            'branch_stocks' => $branchStocks,
            'created_at' => $product->created_at,
            'updated_at' => $product->updated_at,
        ];
    }
}
