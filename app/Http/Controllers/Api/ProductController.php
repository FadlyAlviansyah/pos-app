<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Support\SoftDeleteAware;
use App\Support\TenantScope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $products = TenantScope::apply(
            Product::query(),
            $request->user(),
            'branch_id',
        )
            ->with(['category', 'branch'])
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $products]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $businessId = $user->role === 'admin'
            ? $request->input('business_id')
            : $user->business_id;
        $branchId = $user->role === 'admin'
            ? $request->input('branch_id')
            : $user->branch_id;

        $validated = $request->validate([
            'business_id' => ['sometimes', 'nullable', 'exists:businesses,id'],
            'branch_id' => ['sometimes', 'nullable', 'exists:branches,id'],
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
                        ->where('branch_id', $branchId)
                        ->whereNull('deleted_at')),
            ],
            'name' => ['required', 'string', 'max:255'],
            'price' => ['required', 'numeric', 'min:0'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'min_stock' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $product = SoftDeleteAware::restoreOrCreate(Product::class, [
            'business_id' => $businessId,
            'branch_id' => $branchId,
            'sku' => $validated['sku'],
        ], [
            ...$validated,
        ]);

        return response()->json([
            'message' => 'Produk berhasil dibuat.',
            'data' => $product->load(['category', 'branch']),
        ], 201);
    }

    public function show(Request $request, string $product): JsonResponse
    {
        $product = $this->findProduct($request, $product);

        return response()->json(['data' => $product->load(['category', 'branch'])]);
    }

    public function update(Request $request, string $product): JsonResponse
    {
        $product = $this->findProduct($request, $product);
        $user = $request->user();
        $businessId = $user->role === 'admin'
            ? $request->input('business_id', $product->business_id)
            : $user->business_id;
        $branchId = $user->role === 'admin'
            ? $request->input('branch_id', $product->branch_id)
            : $user->branch_id;

        $validated = $request->validate([
            'business_id' => ['sometimes', 'nullable', 'exists:businesses,id'],
            'branch_id' => ['sometimes', 'nullable', 'exists:branches,id'],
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
                        ->where('branch_id', $branchId)
                        ->whereNull('deleted_at'))
                    ->ignore($product->id),
            ],
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'price' => ['sometimes', 'required', 'numeric', 'min:0'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'min_stock' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $product->update([
            ...$validated,
            'business_id' => $businessId,
            'branch_id' => $branchId,
        ]);

        return response()->json([
            'message' => 'Produk berhasil diperbarui.',
            'data' => $product->load(['category', 'branch']),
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
        return TenantScope::apply(
            Product::query(),
            $request->user(),
            'branch_id',
        )
            ->whereKey($product)
            ->firstOrFail();
    }
}
