<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\SoftDeleteAware;
use App\Support\TenantScope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    private const ROLE_LEVEL = [
        'staff' => 0,
        'manager' => 1,
        'owner' => 2,
        'admin' => 3,
    ];

    public function index(Request $request): JsonResponse
    {
        $users = TenantScope::apply(
            User::query(),
            $request->user(),
            'business_id',
        )
            ->with(['business', 'branch'])
            ->latest()
            ->get();

        return response()->json(['data' => $users]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->whereNull('deleted_at'),
            ],
            'password' => ['required', 'string', 'min:6'],
            'role' => ['required', 'in:staff,manager,owner,admin'],
            'business_id' => ['nullable', 'exists:businesses,id'],
            'branch_id' => ['nullable', 'exists:branches,id'],
        ]);

        $this->ensureCanAssignRole($request, $validated['role']);

        $validated['password'] = Hash::make($validated['password']);
        $user = SoftDeleteAware::restoreOrCreate(User::class, [
            'email' => $validated['email'],
        ], $validated);

        return response()->json(['message' => 'Pengguna berhasil dibuat.', 'data' => $user->load(['business', 'branch'])], 201);
    }

    public function show(User $user): JsonResponse
    {
        return response()->json(['data' => $user->load(['business', 'branch'])]);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        $this->ensureCanManage($request, $user);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => [
                'sometimes',
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')
                    ->whereNull('deleted_at')
                    ->ignore($user->id),
            ],
            'password' => ['sometimes', 'nullable', 'string', 'min:6'],
            'role' => ['sometimes', 'required', 'in:staff,manager,owner,admin'],
            'business_id' => ['sometimes', 'nullable', 'exists:businesses,id'],
            'branch_id' => ['sometimes', 'nullable', 'exists:branches,id'],
        ]);

        if (isset($validated['role'])) {
            $this->ensureCanAssignRole($request, $validated['role']);
        }

        if (empty($validated['password'])) {
            unset($validated['password']);
        } else {
            $validated['password'] = Hash::make($validated['password']);
        }

        $user->update($validated);

        return response()->json(['message' => 'Pengguna berhasil diperbarui.', 'data' => $user->load(['business', 'branch'])]);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        $this->ensureCanManage($request, $user);

        $user->delete();

        return response()->json(['message' => 'Pengguna berhasil dihapus.']);
    }

    private function ensureCanManage(Request $request, User $target): void
    {
        $actor = $request->user();

        abort_unless(
            $actor instanceof User
                && (self::ROLE_LEVEL[$actor->role] ?? -1) > (self::ROLE_LEVEL[$target->role] ?? -1),
            403,
            'Anda tidak dapat mengedit atau menghapus pengguna dengan role setingkat atau lebih tinggi.',
        );
    }

    private function ensureCanAssignRole(Request $request, string $role): void
    {
        $actor = $request->user();

        abort_unless(
            $actor instanceof User
                && (self::ROLE_LEVEL[$actor->role] ?? -1) > (self::ROLE_LEVEL[$role] ?? -1),
            403,
            'Anda hanya dapat membuat atau menetapkan role di bawah role Anda.',
        );
    }
}
