<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Service;
use App\Models\ServiceBooking;
use App\Models\User;
use App\Support\TenantScope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ServiceBookingController extends Controller
{
    private function validateScheduleAvailability(
        int $branchId,
        int $staffId,
        string $startAt,
        string $endAt,
        ?int $ignoreBookingId = null
    ): ?string {
        // 1. Cek apakah pegawai yang dipilih valid & ber-role staff di cabang tersebut
        $staffExists = User::query()
            ->where('id', $staffId)
            ->where('branch_id', $branchId)
            ->where('role', 'staff')
            ->exists();

        if (! $staffExists) {
            return 'Pegawai yang dipilih bukan staff aktif di cabang ini.';
        }

        // Query dasar untuk booking aktif yang waktunya bertabrakan
        $overlapQuery = ServiceBooking::query()
            ->where('branch_id', $branchId)
            ->whereNotIn('status', ['cancelled', 'completed'])
            ->when($ignoreBookingId, fn ($q) => $q->where('id', '!=', $ignoreBookingId))
            ->where('start_at', '<', $endAt)
            ->where('end_at', '>', $startAt);

        // 2. Cek apakah staff tersebut sudah punya booking di jam yang sama
        $staffBusy = (clone $overlapQuery)
            ->where('user_id', $staffId)
            ->exists();

        if ($staffBusy) {
            return 'Staff yang dipilih sudah memiliki jadwal booking di waktu tersebut.';
        }

        // 3. Cek kapasitas total booking vs jumlah staff di cabang
        $totalStaff = User::query()
            ->where('branch_id', $branchId)
            ->where('role', 'staff')
            ->count();

        $overlappingCount = (clone $overlapQuery)->count();

        if ($overlappingCount >= $totalStaff) {
            return "Slot booking penuh. Maksimal {$totalStaff} booking di waktu yang sama sesuai jumlah staff.";
        }

        return null;
    }

    public function index(Request $request): JsonResponse
    {
        $bookings = TenantScope::apply(
            ServiceBooking::query(),
            $request->user(),
            'branch_id',
        )
            ->with(['branch:id,name', 'customer:id,name,phone', 'user', 'service'])
            ->orderByRaw("FIELD(status, 'pending', 'confirmed', 'in_progress', 'completed', 'cancelled')")
            ->orderBy('start_at')
            ->get();

        return response()->json(['data' => $bookings]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        $isBranchStaff = in_array($user->role, ['manager', 'staff'], true);
        if ($isBranchStaff) {
            // Hanya kunci branch_id; user_id tetap boleh dipilih dari daftar staff cabang tersebut
            $request->merge([
                'branch_id' => $user->branch_id,
            ]);
        }

        $businessId = $user->role === 'admin'
            ? ($request->input('business_id')
                ?? Branch::query()->whereKey($request->input('branch_id'))->value('business_id'))
            : $user->business_id;

        $price = (int) $request->input('price', 0);
        $minDp = (int) ceil($price * 0.3);

        // Status selain pending/cancelled membutuhkan minimal DP 30%
        $requiresDp = in_array($request->input('status'), ['confirmed', 'in_progress', 'completed'], true);

        $validated = $request->validate([
            'business_id' => [
                Rule::requiredIf($user->role === 'admin'),
                'nullable',
                'exists:businesses,id',
            ],
            'branch_id' => [
                'required',
                Rule::exists('branches', 'id')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->whereNull('deleted_at')),
            ],
            'customer_id' => [
                'required',
                Rule::exists('customers', 'id')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->whereNull('deleted_at')),
            ],
            'user_id' => [
                'required',
                Rule::exists('users', 'id')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->where('role', 'staff')
                        ->whereNull('deleted_at')),
            ],
            'service_id' => [
                'required',
                Rule::exists('services', 'id')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->whereNull('deleted_at')),
            ],
            'start_at' => ['required', 'date'],
            'end_at' => ['required', 'date', 'after:start_at'],
            'price' => ['required', 'numeric', 'min:0'],
            'down_payment' => [
                'nullable',
                'numeric',
                'min:0',
                "max:{$price}",
                function (string $attribute, mixed $value, \Closure $fail) use ($requiresDp, $minDp) {
                    if ($requiresDp && (int) $value < $minDp) {
                        $fail("DP minimal 30% (Rp " . number_format($minDp, 0, ',', '.') . ") wajib dibayar untuk status selain Menunggu.");
                    }
                },
            ],
            'status' => ['required', 'in:pending,confirmed,in_progress,cancelled'],
            'notes' => ['nullable', 'string'],
        ]);

        $validated['down_payment'] = (int) ($validated['down_payment'] ?? 0);

        if (! isset($validated['price']) || $validated['price'] === '') {
            $validated['price'] = Service::query()
                ->whereKey($validated['service_id'])
                ->value('price') ?? 0;
        }

        // Validasi ketersediaan staff & kapasitas booking paralel
        if ($validated['status'] !== 'cancelled') {
            $conflictError = $this->validateScheduleAvailability(
                (int) $validated['branch_id'],
                (int) $validated['user_id'],
                $validated['start_at'],
                $validated['end_at'],
            );

            if ($conflictError) {
                return response()->json(['message' => $conflictError], 422);
            }
        }

        $booking = ServiceBooking::create([
            ...$validated,
            'business_id' => $businessId,
        ]);

        return response()->json([
            'message' => 'Booking layanan berhasil dibuat.',
            'data' => $booking->load(['branch', 'customer', 'user', 'service']),
        ], 201);
    }

    public function show(Request $request, string $booking): JsonResponse
    {
        $booking = $this->findBooking($request, $booking);

        return response()->json([
            'data' => $booking->load(['branch', 'customer', 'user', 'service']),
        ]);
    }

    public function update(Request $request, string $booking): JsonResponse
    {
        $booking = $this->findBooking($request, $booking);

        if (in_array($booking->status, ['completed', 'cancelled'], true)) {
            return response()->json([
                'message' => 'Booking yang sudah selesai atau dibatalkan tidak dapat diperbarui.',
            ], 422);
        }

        if ($booking->status === 'in_progress') {
            $hasOtherFields = $request->hasAny([
                'branch_id', 'customer_id', 'user_id', 'service_id',
                'start_at', 'end_at', 'price', 'down_payment', 'notes',
            ]);

            if ($hasOtherFields) {
                return response()->json([
                    'message' => 'Booking yang sedang berlangsung tidak dapat diedit, hanya statusnya yang dapat diubah.',
                ], 422);
            }
        }

        $businessId = $booking->business_id;
        $user = $request->user();

        if (in_array($user->role, ['manager', 'staff'], true)) {
            // Hanya kunci branch_id agar manager/staff tetap bisa ganti staff yang menangani
            $request->merge([
                'branch_id' => $booking->branch_id,
            ]);
        }

        $startAt = $request->input('start_at', $booking->start_at);
        $endAt = $request->input('end_at', $booking->end_at);

        $effectivePrice = (int) $request->input('price', $booking->price);
        $effectiveDp = (int) $request->input('down_payment', $booking->down_payment);
        $minDp = (int) ceil($effectivePrice * 0.3);

        $validated = $request->validate([
            'branch_id' => [
                'sometimes',
                'required',
                Rule::exists('branches', 'id')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->whereNull('deleted_at')),
            ],
            'customer_id' => [
                'sometimes',
                'required',
                Rule::exists('customers', 'id')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->whereNull('deleted_at')),
            ],
            'user_id' => [
                'sometimes',
                'required',
                Rule::exists('users', 'id')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->where('role', 'staff')
                        ->whereNull('deleted_at')),
            ],
            'service_id' => [
                'sometimes',
                'required',
                Rule::exists('services', 'id')
                    ->where(fn ($query) => $query
                        ->where('business_id', $businessId)
                        ->whereNull('deleted_at')),
            ],
            'start_at' => ['sometimes', 'required', 'date'],
            'end_at' => [
                'sometimes',
                'required',
                'date',
                Rule::date()->after($startAt),
            ],
            'price' => ['sometimes', 'required', 'numeric', 'min:0'],
            'down_payment' => ['sometimes', 'numeric', 'min:0', "max:{$effectivePrice}"],
            'status' => [
                'sometimes',
                'required',
                'in:pending,confirmed,in_progress,completed,cancelled',
                function (string $attribute, mixed $value, \Closure $fail) use ($effectivePrice, $effectiveDp, $minDp, $booking) {
                    if ($value === 'completed' && $booking->status !== 'completed' && $effectiveDp < $effectivePrice) {
                        $fail('Status Selesai hanya dapat ditetapkan melalui proses pelunasan di Kasir (POS).');
                    }

                    $requiresDp = in_array($value, ['confirmed', 'in_progress'], true);
                    if ($requiresDp && $effectiveDp < $minDp) {
                        $fail("Status tidak dapat diubah ke {$value} karena DP belum memenuhi minimal 30% (Rp " . number_format($minDp, 0, ',', '.') . ").");
                    }
                },
            ],
            'notes' => ['sometimes', 'nullable', 'string'],
        ]);

        $newBranchId = (int) ($validated['branch_id'] ?? $booking->branch_id);
        $newUserId = (int) ($validated['user_id'] ?? $booking->user_id);
        $newStatus = $validated['status'] ?? $booking->status;

        // Validasi ketersediaan staff & kapasitas booking paralel
        if (! in_array($newStatus, ['cancelled', 'completed'], true)) {
            $conflictError = $this->validateScheduleAvailability(
                $newBranchId,
                $newUserId,
                (string) $startAt,
                (string) $endAt,
                $booking->id,
            );

            if ($conflictError) {
                return response()->json(['message' => $conflictError], 422);
            }
        }

        $booking->update($validated);

        return response()->json([
            'message' => 'Booking layanan berhasil diperbarui.',
            'data' => $booking->load(['branch', 'customer', 'user', 'service']),
        ]);
    }

    /**
     * Endpoint khusus untuk bayar DP susulan dan menaikkan status ke confirmed.
     */
    public function payDownPayment(Request $request, string $booking): JsonResponse
    {
        $booking = $this->findBooking($request, $booking);

        if ($booking->status !== 'pending') {
            return response()->json([
                'message' => 'Pembayaran DP hanya dapat dilakukan untuk booking berstatus menunggu (pending).',
            ], 422);
        }

        $minDp = (int) ceil($booking->price * 0.3);

        $validated = $request->validate([
            'down_payment' => ['required', 'numeric', "min:{$minDp}", "max:{$booking->price}"],
        ], [
            'down_payment.min' => 'DP minimal adalah 30% (Rp ' . number_format($minDp, 0, ',', '.') . ').',
            'down_payment.max' => 'DP tidak boleh melebihi harga layanan.',
        ]);

        $booking->update([
            'down_payment' => (int) $validated['down_payment'],
            'status' => 'confirmed',
        ]);

        return response()->json([
            'message' => 'DP berhasil dibayar dan status booking diubah menjadi dikonfirmasi.',
            'data' => $booking->load(['branch', 'customer', 'user', 'service']),
        ]);
    }

    public function destroy(Request $request, string $booking): JsonResponse
    {
        $booking = $this->findBooking($request, $booking);
        $booking->delete();

        return response()->json(['message' => 'Booking layanan berhasil dihapus.']);
    }

    private function findBooking(Request $request, string $booking): ServiceBooking
    {
        return TenantScope::apply(
            ServiceBooking::query(),
            $request->user(),
            'branch_id',
        )
            ->whereKey($booking)
            ->firstOrFail();
    }
}