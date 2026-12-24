<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Business;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class BusinessController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => Business::withCount('branches')->orderBy('name')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'unique:businesses,slug'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string'],
            'logo' => ['nullable', 'string', 'max:255'],
            'status' => ['required', 'in:active,inactive,suspended'],
        ]);
        $validated['slug'] ??= Str::slug($validated['name']);

        $business = Business::create($validated);

        return response()->json(['message' => 'Bisnis berhasil dibuat.', 'data' => $business], 201);
    }

    public function show(Business $business): JsonResponse
    {
        return response()->json(['data' => $business->loadCount('branches')]);
    }

    public function update(Request $request, Business $business): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => ['sometimes', 'nullable', 'string', 'max:255', 'unique:businesses,slug,'.$business->id],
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
