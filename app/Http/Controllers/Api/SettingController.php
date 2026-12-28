<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Business;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class SettingController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $user = $request->user()?->load(['business', 'branch']);

        return response()->json([
            'data' => [
                'business' => $user?->business,
                'branch' => $user?->branch,
            ],
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();
        $canEditBusiness = in_array($user->role, ['admin', 'owner'], true);
        $canEditBranch = in_array($user->role, ['admin', 'owner', 'manager'], true) && $user->branch_id !== null;

        if (! $canEditBusiness && ! $canEditBranch) {
            abort(403, 'Anda tidak memiliki akses untuk mengubah pengaturan ini.');
        }

        $rules = [];

        if ($canEditBusiness && $request->has('business')) {
            $rules = array_merge($rules, [
                'business' => ['array'],
                'business.name' => ['required', 'string', 'max:255'],
                'business.slug' => [
                    'required',
                    'string',
                    'max:255',
                    Rule::unique('businesses', 'slug')->ignore($user->business_id),
                ],
                'business.address' => ['nullable', 'string'],
                'business.phone' => ['nullable', 'string', 'max:50'],
                'business.email' => ['nullable', 'email', 'max:255'],
                'business.tax_rate' => ['required', 'numeric', 'min:0', 'max:100'],
            ]);
        }

        if ($canEditBranch && $request->has('branch')) {
            $rules = array_merge($rules, [
                'branch' => ['array'],
                'branch.name' => ['required', 'string', 'max:255'],
                'branch.code' => [
                    'required',
                    'string',
                    'max:50',
                    Rule::unique('branches', 'code')->ignore($user->branch_id),
                ],
                'branch.address' => ['nullable', 'string'],
                'branch.phone' => ['nullable', 'string', 'max:50'],
            ]);
        }

        $validated = $request->validate($rules);

        $result = DB::transaction(function () use ($user, $validated, $canEditBusiness, $canEditBranch): array {
            $updatedBusiness = null;
            $updatedBranch = null;

            if ($canEditBusiness && isset($validated['business'])) {
                $businessData = $validated['business'];
                $businessData['slug'] = filled($businessData['slug'] ?? null)
                    ? Str::slug($businessData['slug'])
                    : Str::slug($businessData['name']);

                $business = Business::query()->findOrFail($user->business_id);
                $business->update($businessData);
                $updatedBusiness = $business->fresh();
            }

            if ($canEditBranch && isset($validated['branch'])) {
                $branch = Branch::query()
                    ->whereKey($user->branch_id)
                    ->where('business_id', $user->business_id)
                    ->firstOrFail();
                $branch->update($validated['branch']);
                $updatedBranch = $branch->fresh();
            }

            return [
                'business' => $updatedBusiness,
                'branch' => $updatedBranch,
            ];
        });

        return response()->json([
            'message' => 'Pengaturan berhasil disimpan.',
            'data' => $result,
        ]);
    }
}