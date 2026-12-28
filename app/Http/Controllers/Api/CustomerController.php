<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Support\SoftDeleteAware;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CustomerController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $customers = Customer::query()
            ->where('business_id', $request->user()->business_id)
            ->withCount('transactions')
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $customers]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => [
                'required',
                'string',
                'max:255',
                Rule::unique('customers', 'phone')
                    ->where(fn ($query) => $query
                        ->where('business_id', $user->business_id)
                        ->whereNull('deleted_at')),
            ],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string'],
            'points' => ['sometimes', 'integer', 'min:0'],
        ]);

        if ($user->business_id) {
            $validated['business_id'] = $user->business_id;
            $validated['branch_id'] = $user->branch_id;
        }

        $customer = $validated['phone'] ?? null
            ? SoftDeleteAware::restoreOrCreate(Customer::class, [
                'business_id' => $validated['business_id'],
                'phone' => $validated['phone'],
            ], $validated)
            : Customer::create($validated);

        return response()->json(['message' => 'Pelanggan berhasil dibuat.', 'data' => $customer], 201);
    }

    public function show(Customer $customer): JsonResponse
    {
        return response()->json(['data' => $customer->loadCount('transactions')]);
    }

    public function update(Request $request, Customer $customer): JsonResponse
    {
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

    public function destroy(Customer $customer): JsonResponse
    {
        $customer->delete();

        return response()->json(['message' => 'Pelanggan berhasil dihapus.']);
    }
}
