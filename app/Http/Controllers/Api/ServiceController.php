<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Service;
use App\Support\SoftDeleteAware;
use App\Support\TenantScope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ServiceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $services = Service::query()
            ->where('business_id', $request->user()->business_id)
            ->with('category')
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $services]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $businessId = $user->role === 'admin'
            ? $request->input('business_id')
            : $user->business_id;

        $validated = $request->validate([
            'business_id' => ['sometimes', 'nullable', 'exists:businesses,id'],
            'category_id' => [
                'nullable',
                Rule::exists('categories', 'id')
                    ->where(fn ($query) => $query->where('business_id', $businessId)),
            ],
            'code' => [
                'required',
                'string',
                'max:255',
                Rule::unique('services', 'code')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->whereNull('deleted_at')),
            ],
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'price' => ['required', 'numeric', 'min:0'],
            'duration_minutes' => ['sometimes', 'integer', 'min:1'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $service = SoftDeleteAware::restoreOrCreate(Service::class, [
            'business_id' => $businessId,
            'code' => $validated['code'],
        ], [
            ...$validated,
        ]);

        return response()->json([
            'message' => 'Layanan berhasil dibuat.',
            'data' => $service->load('category'),
        ], 201);
    }

    public function show(Request $request, string $service): JsonResponse
    {
        $service = $this->findService($request, $service);

        return response()->json(['data' => $service->load('category')]);
    }

    public function update(Request $request, string $service): JsonResponse
    {
        $service = $this->findService($request, $service);
        $user = $request->user();
        $businessId = $user->role === 'admin'
            ? $request->input('business_id', $service->business_id)
            : $user->business_id;

        $validated = $request->validate([
            'business_id' => ['sometimes', 'nullable', 'exists:businesses,id'],
            'category_id' => [
                'nullable',
                Rule::exists('categories', 'id')
                    ->where(fn ($query) => $query->where('business_id', $businessId)),
            ],
            'code' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                Rule::unique('services', 'code')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->whereNull('deleted_at'))
                    ->ignore($service->id),
            ],
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'price' => ['sometimes', 'required', 'numeric', 'min:0'],
            'duration_minutes' => ['sometimes', 'integer', 'min:1'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $service->update([
            ...$validated,
            'business_id' => $businessId,
        ]);

        return response()->json([
            'message' => 'Layanan berhasil diperbarui.',
            'data' => $service->load('category'),
        ]);
    }

    public function destroy(Request $request, string $service): JsonResponse
    {
        $service = $this->findService($request, $service);
        $service->delete();

        return response()->json(['message' => 'Layanan berhasil dihapus.']);
    }

    private function findService(Request $request, string $service): Service
    {
        return TenantScope::apply(Service::query(), $request->user())
            ->whereKey($service)
            ->firstOrFail();
    }
}
