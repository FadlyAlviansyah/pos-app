<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\User;
use App\Support\SoftDeleteAware;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class BusinessController extends Controller
{
    public function index(): JsonResponse
    {
        $businesses = Business::with(['branches', 'users'])
            ->withCount(['branches', 'users as employee_count'])
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $businesses]);
    }

    public function store(Request $request): JsonResponse
    {
        $request->merge([
            'slug' => $request->filled('slug')
                ? $request->input('slug')
                : Str::slug((string) $request->input('name')),
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => [
                'required',
                'string',
                'max:255',
                Rule::unique('businesses', 'slug')->whereNull('deleted_at'),
            ],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string'],
            'logo' => ['nullable', 'string', 'max:255'],
            'status' => ['required', 'in:active,inactive,suspended'],
            'owner_name' => ['required', 'string', 'max:255'],
            'owner_email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->whereNull('deleted_at'),
            ],
            'owner_password' => ['required', 'string', 'min:6'],
        ]);

        [$business, $owner] = DB::transaction(function () use ($validated): array {
            $business = SoftDeleteAware::restoreOrCreate(Business::class, [
                'slug' => $validated['slug'],
            ], [
                'name' => $validated['name'],
                'email' => $validated['email'] ?? null,
                'phone' => $validated['phone'] ?? null,
                'address' => $validated['address'] ?? null,
                'logo' => $validated['logo'] ?? null,
                'status' => $validated['status'],
            ]);

            $owner = SoftDeleteAware::restoreOrCreate(User::class, [
                'email' => $validated['owner_email'],
            ], [
                'business_id' => $business->id,
                'name' => $validated['owner_name'],
                'role' => 'owner',
                'password' => Hash::make($validated['owner_password']),
            ]);

            return [$business, $owner];
        });

        return response()->json([
            'message' => 'Bisnis dan akun owner berhasil dibuat.',
            'data' => $business,
            'owner' => $owner,
        ], 201);
    }

    public function show(Business $business): JsonResponse
    {
        return response()->json(['data' => $business->loadCount('branches')]);
    }

    public function update(Request $request, Business $business): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => [
                'sometimes',
                'nullable',
                'string',
                'max:255',
                Rule::unique('businesses', 'slug')
                    ->whereNull('deleted_at')
                    ->ignore($business->id),
            ],
            'email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:255'],
            'address' => ['sometimes', 'nullable', 'string'],
            'logo' => ['sometimes', 'nullable', 'string', 'max:255'],
            'status' => ['sometimes', 'required', 'in:active,inactive,suspended'],
        ]);
        $business->update($validated);

        return response()->json(['message' => 'Bisnis berhasil diperbarui.', 'data' => $business]);
    }

    public function destroy(Business $business): JsonResponse
    {
        $business->delete();

        return response()->json(['message' => 'Bisnis berhasil dihapus.']);
    }
}
