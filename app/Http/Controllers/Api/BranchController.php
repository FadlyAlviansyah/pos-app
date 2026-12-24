<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Business;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BranchController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Branch::with(['business', 'users'])
            ->withCount('users')
            ->orderBy('name');

        if ($request->user()?->role === 'owner') {
            $query->where('business_id', $request->user()?->business_id);
        }

        return response()->json(['data' => $query->get()]);
    }

    public function businessOptions(Request $request): JsonResponse
    {
        $query = Business::query()->orderBy('name');

        if ($request->user()?->role === 'owner') {
            $query->whereKey($request->user()?->business_id);
        }

        return response()->json(['data' => $query->get(['id', 'name'])]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'business_id' => ['required', 'exists:businesses,id'],
            'code' => ['required', 'string', 'max:255', 'unique:branches,code'],
            'name' => ['required', 'string', 'max:255'],
            'address' => ['nullable', 'string'],
            'phone' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        $branch = Branch::create($validated);

        return response()->json(['message' => 'Cabang berhasil dibuat.', 'data' => $branch->load('business')], 201);
    }

    public function show(Branch $branch): JsonResponse
    {
        return response()->json(['data' => $branch->load('business')]);
    }

    public function update(Request $request, Branch $branch): JsonResponse
    {
        $validated = $request->validate([
            'business_id' => ['sometimes', 'required', 'exists:businesses,id'],
            'code' => ['sometimes', 'required', 'string', 'max:255', 'unique:branches,code,'.$branch->id],
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'address' => ['sometimes', 'nullable', 'string'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        $branch->update($validated);

        return response()->json(['message' => 'Cabang berhasil diperbarui.', 'data' => $branch->load('business')]);
    }

    public function destroy(Branch $branch): JsonResponse
    {
        $branch->delete();

        return response()->json(['message' => 'Cabang berhasil dihapus.']);
    }
}
