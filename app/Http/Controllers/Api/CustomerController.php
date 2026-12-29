<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Customer;
use App\Support\SoftDeleteAware;
use App\Support\TenantScope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CustomerController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $customers = TenantScope::apply(Customer::query(), $request->user())
            ->withCount('transactions')
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $customers]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $businessId = $user->business_id;

        if ($user->role === 'admin') {
            if ($request->filled('business_id')) {
                $businessId = (int) $request->integer('business_id');
            } elseif ($request->filled('branch_id')) {
                $businessId = Branch::query()
                    ->whereKey($request->integer('branch_id'))
                    ->value('business_id');
            }

            if (! $businessId) {
                abort(422, 'Bisnis atau cabang wajib dipilih.');
            }
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => [
                'required',
                'string',
                'max:255',
                Rule::unique('customers', 'phone')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->whereNull('deleted_at')),
            ],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string'],
            'points' => ['sometimes', 'integer', 'min:0'],
            'business_id' => ['sometimes', 'nullable', 'exists:businesses,id'],
            'branch_id' => ['sometimes', 'nullable', 'exists:branches,id'],
        ]);

        $validated['business_id'] = $businessId;
        unset($validated['branch_id']);

        $customer = $validated['phone'] ?? null
            ? SoftDeleteAware::restoreOrCreate(Customer::class, [
                'business_id' => $validated['business_id'],
                'phone' => $validated['phone'],
            ], $validated)
            : Customer::create($validated);

        return response()->json(['message' => 'Pelanggan berhasil dibuat.', 'data' => $customer], 201);
    }

    public function show(Request $request, string $customer): JsonResponse
    {
        $customer = $this->findCustomer($request, $customer);

        return response()->json(['data' => $customer->loadCount('transactions')]);
    }

    public function update(Request $request, string $customer): JsonResponse
    {
        $customer = $this->findCustomer($request, $customer);
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'phone' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                Rule::unique('customers', 'phone')
                    ->where(fn ($query) => $query
                        ->where('business_id', $customer->business_id)
                        ->whereNull('deleted_at'))
                    ->ignore($customer->id),
            ],
            'email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'address' => ['sometimes', 'nullable', 'string'],
            'points' => ['sometimes', 'integer', 'min:0'],
        ]);

        $customer->update($validated);

        return response()->json(['message' => 'Pelanggan berhasil diperbarui.', 'data' => $customer]);
    }

    public function destroy(Request $request, string $customer): JsonResponse
    {
        $customer = $this->findCustomer($request, $customer);
        $customer->delete();

        return response()->json(['message' => 'Pelanggan berhasil dihapus.']);
    }

    private function findCustomer(Request $request, string $customer): Customer
    {
        return TenantScope::apply(Customer::query(), $request->user())
            ->whereKey($customer)
            ->firstOrFail();
    }
}
