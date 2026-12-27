<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Support\SoftDeleteAware;
use App\Support\TenantScope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CategoryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $categories = Category::query()
            ->where('business_id', $request->user()->business_id)
            ->withCount(['products', 'services'])
            ->orderBy('name')
            ->get()
            ->map(function ($category) {
                $products = $category->products_count ?? 0;
                $services = $category->services_count ?? 0;

                $category->total_items = $products + $services;

                return $category;
            });

        return response()->json(['data' => $categories]);
    }

    public function store(Request $request): JsonResponse
    {
        $businessId = $request->user()->role === 'admin'
            ? $request->input('business_id')
            : $request->user()->business_id;

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => [
                'required',
                'string',
                'max:255',
                Rule::unique('categories', 'slug')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->whereNull('deleted_at')),
            ],
            'business_id' => ['sometimes', 'nullable', 'exists:businesses,id'],
        ]);

        $category = SoftDeleteAware::restoreOrCreate(Category::class, [
            'business_id' => $businessId,
            'slug' => $validated['slug'] ?? Str::slug($validated['name']),
        ], [
            'name' => $validated['name'],
        ]);

        return response()->json(['message' => 'Kategori berhasil dibuat.', 'data' => $category], 201);
    }

    public function show(Request $request, string $category): JsonResponse
    {
        $category = $this->findCategory($request, $category);

        return response()->json([
            'data' => $category->loadCount(['products', 'services']),
        ]);
    }

    public function update(Request $request, string $category): JsonResponse
    {
        $category = $this->findCategory($request, $category);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => [
                'sometimes',
                'nullable',
                'string',
                'max:255',
                Rule::unique('categories', 'slug')
                    ->where(fn ($query) => $query
                        ->where('business_id', $category->business_id)
                        ->whereNull('deleted_at'))
                    ->ignore($category->id),
            ],
        ]);

        if (isset($validated['name']) && ! isset($validated['slug'])) {
            $validated['slug'] = Str::slug($validated['name']);
        }

        $category->update($validated);

        return response()->json(['message' => 'Kategori berhasil diperbarui.', 'data' => $category]);
    }

    public function destroy(Request $request, string $category): JsonResponse
    {
        $category = $this->findCategory($request, $category);
        $category->delete();

        return response()->json(['message' => 'Kategori berhasil dihapus.']);
    }

    private function findCategory(Request $request, string $category): Category
    {
        return TenantScope::apply(Category::query(), $request->user())
            ->whereKey($category)
            ->firstOrFail();
    }
}
