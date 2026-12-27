<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Business;
use App\Support\BranchStock;
use App\Support\SoftDeleteAware;
use App\Support\TenantScope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class BranchController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $branches = Branch::query()
            ->where('business_id', $request->user()->business_id)
            ->with(['business', 'users'])
            ->withCount('users')
            ->orderBy('name')
            ->get();
            
        return response()->json(['data' => $branches]);
    }

    public function businessOptions(Request $request): JsonResponse
    {
        $query = Business::query()->orderBy('name');

        if (in_array($request->user()?->role, ['owner', 'manager'], true)) {
            $query->whereKey($request->user()?->business_id);
        }

        return response()->json(['data' => $query->get(['id', 'name'])]);
    }

    public function store(Request $request): JsonResponse
    {
        $businessId = in_array($request->user()?->role, ['owner', 'manager'], true)
            ? $request->user()?->business_id
            : $request->input('business_id');

        $validated = $request->validate([
            'business_id' => [
                Rule::requiredIf($request->user()?->role === 'admin'),
                'nullable',
                'exists:businesses,id',
            ],
            'code' => [
                'required',
                'string',
                'max:255',
                Rule::unique('branches', 'code')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->whereNull('deleted_at')),
            ],
            'name' => ['required', 'string', 'max:255'],
            'address' => ['nullable', 'string'],
            'phone' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (in_array($request->user()?->role, ['owner', 'manager'], true)) {
            $validated['business_id'] = $request->user()?->business_id;
        }

        $branch = DB::transaction(function () use ($validated): Branch {
            $branch = SoftDeleteAware::restoreOrCreate(Branch::class, [
                'business_id' => $validated['business_id'],
                'code' => $validated['code'],
            ], $validated);

            BranchStock::ensureForBranch($branch);

            return $branch;
        });

        return response()->json(['message' => 'Cabang berhasil dibuat.', 'data' => $branch->load('business')], 201);
    }

    public function show(Request $request, string $branch): JsonResponse
    {
        $branch = $this->findBranch($request, $branch);

        return response()->json(['data' => $branch->load('business')]);
    }

    public function update(Request $request, string $branch): JsonResponse
    {
        $branch = $this->findBranch($request, $branch);
        $businessId = $request->input('business_id', $branch->business_id);

        $validated = $request->validate([
            'business_id' => ['sometimes', 'required', 'exists:businesses,id'],
            'code' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                Rule::unique('branches', 'code')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->whereNull('deleted_at'))
                    ->ignore($branch->id),
            ],
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'address' => ['sometimes', 'nullable', 'string'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        $branch->update($validated);

        return response()->json(['message' => 'Cabang berhasil diperbarui.', 'data' => $branch->load('business')]);
    }

    public function destroy(Request $request, string $branch): JsonResponse
    {
        $branch = $this->findBranch($request, $branch);
        $branch->delete();

        return response()->json(['message' => 'Cabang berhasil dihapus.']);
    }

    private function findBranch(Request $request, string $branch): Branch
    {
        return TenantScope::apply(Branch::query(), $request->user(), 'id')
            ->whereKey($branch)
            ->firstOrFail();
    }
}
