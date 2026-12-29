<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Customer;
use App\Models\Product;
use App\Models\ServiceBooking;
use App\Models\Transaction;
use App\Support\BranchStock;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class TransactionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Transaction::with(['user', 'customer', 'branch', 'items', 'paymentDetails'])
            ->latest();

        $this->applyScope($query, $request);

        return response()->json(['data' => $query->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $branch = BranchStock::resolveBranch(
            $user,
            $request->filled('branch_id') ? $request->integer('branch_id') : null,
        );

        $validated = $request->validate([
            'branch_id' => ['sometimes', 'nullable', 'exists:branches,id'],
            'customer_id' => ['nullable', 'exists:customers,id'],
            'payment_method' => ['required', 'in:cash,qris,transfer,debit'],
            'discount' => ['sometimes', 'numeric', 'min:0'],
            'tax' => ['sometimes', 'numeric', 'min:0'],
            'redeemed_points' => ['sometimes', 'integer', 'min:0'],
            'paid_amount' => ['sometimes', 'numeric', 'min:0'],
            'status' => ['sometimes', 'in:completed,cancelled'],
            'notes' => ['nullable', 'string'],
            'items' => ['sometimes', 'array'],
            'items.*.product_id' => [
                'required',
                Rule::exists('products', 'id')
                    ->where(fn ($query) => $query
                        ->where('business_id', $branch->business_id)
                        ->whereNull('deleted_at')),
            ],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'service_booking_ids' => ['sometimes', 'array'],
            'service_booking_ids.*' => [
                'required',
                'integer',
                Rule::exists('service_bookings', 'id')
                    ->where(fn ($query) => $query
                        ->where('branch_id', $branch->id)
                        ->whereNull('deleted_at')),
            ],
        ]);

        if (empty($validated['items']) && empty($validated['service_booking_ids'])) {
            return response()->json([
                'message' => 'Keranjang tidak boleh kosong.',
            ], 422);
        }

        $transaction = DB::transaction(function () use ($validated, $request, $branch): Transaction {
            $status = $validated['status'] ?? 'completed';
            $shouldDeduct = in_array($status, ['completed', 'paid'], true);
            $invoiceNumber = 'INV-'.now()->format('YmdHis').'-'.Str::upper(Str::random(4));
            $subtotal = 0;
            $items = [];
            $productsToDeduct = [];

            foreach ($validated['items'] ?? [] as $input) {
                $product = Product::query()
                    ->whereKey($input['product_id'])
                    ->where('business_id', $branch->business_id)
                    ->firstOrFail();
                $quantity = (int) $input['quantity'];

                if ($shouldDeduct) {
                    $balance = BranchStock::lockRecord($branch, $product);

                    if ((int) $balance->quantity < $quantity) {
                        abort(422, "Stok {$product->name} di cabang {$branch->name} tidak mencukupi (tersisa {$balance->quantity}).");
                    }

                    $productsToDeduct[] = ['product' => $product, 'quantity' => $quantity];
                }

                $lineSubtotal = (float) $product->price * $quantity;
                $subtotal += $lineSubtotal;
                $items[] = [
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'sku' => $product->sku,
                    'price' => $product->price,
                    'quantity' => $quantity,
                    'subtotal' => $lineSubtotal,
                ];
            }

            $bookingsToSettle = [];
            foreach ($validated['service_booking_ids'] ?? [] as $bookingId) {
                $booking = ServiceBooking::query()
                    ->with('service')
                    ->whereKey($bookingId)
                    ->where('branch_id', $branch->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                if (! in_array($booking->status, ['confirmed', 'in_progress'], true)) {
                    abort(422, "Booking #{$booking->id} belum dikonfirmasi atau sudah selesai.");
                }

                $remaining = max(0, (float) $booking->price - (float) $booking->down_payment);
                $subtotal += $remaining;
                $items[] = [
                    'product_id' => null,
                    'product_name' => 'Pelunasan: '.($booking->service?->name ?? 'Layanan'),
                    'sku' => 'BKG-'.$booking->id,
                    'price' => $remaining,
                    'quantity' => 1,
                    'subtotal' => $remaining,
                ];
                $bookingsToSettle[] = $booking;
            }

            $discount = (float) ($validated['discount'] ?? 0);
            $tax = (float) ($validated['tax'] ?? 0);
            $redeemedPoints = (int) ($validated['redeemed_points'] ?? 0);
            $grossTotal = max(0, $subtotal - $discount + $tax);
            $total = max(0, $subtotal - $discount + $tax);
            $paid = (float) ($validated['paid_amount'] ?? $total);

            $customer = null;
            if (! empty($validated['customer_id'])) {
                $customer = Customer::query()
                    ->lockForUpdate()
                    ->findOrFail($validated['customer_id']);
            } elseif ($redeemedPoints > 0) {
                abort(422, 'Pilih pelanggan terlebih dahulu untuk menukarkan poin.');
            }

            if ($redeemedPoints > 0) {
                if ((int) $customer->points < $redeemedPoints) {
                    abort(422, "Poin {$customer->name} tidak mencukupi (tersedia {$customer->points} poin).");
                }

                if ($redeemedPoints > $grossTotal) {
                    $redeemedPoints = (int) floor($grossTotal);
                }
            }

            $pointsDiscount = (float) $redeemedPoints;
            $total = max(0, $grossTotal - $pointsDiscount);
            $paid = (float) ($validated['paid_amount'] ?? $total);

            if ($paid < $total) {
                abort(422, 'Jumlah pembayaran tidak boleh kurang dari total.');
            }

            $pointsEarned = ($shouldDeduct && $customer) ? (int) floor($total / 1000) * 10 : 0;

            $transaction = Transaction::create([
                'invoice_number' => $invoiceNumber,
                'user_id' => $request->user()->id,
                'branch_id' => $branch->id,
                'customer_id' => $validated['customer_id'] ?? null,
                'payment_method' => $validated['payment_method'],
                'subtotal' => $subtotal,
                'discount' => $discount + $pointsDiscount,
                'tax' => $tax,
                'total' => $total,
                'paid_amount' => $paid,
                'change_amount' => max(0, $paid - $total),
                'status' => $status,
                'stock_processed' => $shouldDeduct,
                'notes' => $validated['notes'] ?? null,
            ]);

            if ($shouldDeduct && $customer) {
                $customer->points = max(0, (int) $customer->points - $redeemedPoints + $pointsEarned);
                $customer->save();
            }

            foreach ($items as $item) {
                $transaction->items()->create($item);
            }

            if ($shouldDeduct) {
                foreach ($bookingsToSettle as $booking) {
                    $booking->update([
                        'transaction_id' => $transaction->id,
                        'status' => 'completed',
                    ]);
                }
            }

            foreach ($productsToDeduct as $entry) {
                BranchStock::adjust(
                    $branch,
                    $entry['product'],
                    -$entry['quantity'],
                    $request->user()->id,
                    'sale',
                    'Penjualan '.$invoiceNumber,
                );
            }

            return $transaction;
        });

        return response()->json([
            'message' => 'Transaksi berhasil dibuat.',
            'data' => $transaction->load(['user', 'customer', 'branch', 'items']),
        ], 201);
    }

    public function show(Request $request, string $transaction): JsonResponse
    {
        $transaction = $this->findTransaction($request, $transaction);

        return response()->json([
            'data' => $transaction->load([
                'user',
                'customer',
                'branch.business',
                'items',
                'paymentDetails',
            ]),
        ]);
    }

    public function update(Request $request, string $transaction): JsonResponse
    {
        $transaction = $this->findTransaction($request, $transaction);

        $validated = $request->validate([
            'branch_id' => ['sometimes', 'nullable', 'exists:branches,id'],
            'customer_id' => ['sometimes', 'nullable', 'exists:customers,id'],
            'payment_method' => ['sometimes', 'in:cash,qris,transfer,debit'],
            'discount' => ['sometimes', 'numeric', 'min:0'],
            'tax' => ['sometimes', 'numeric', 'min:0'],
            'paid_amount' => ['sometimes', 'numeric', 'min:0'],
            'status' => ['sometimes', 'in:completed,cancelled'],
            'notes' => ['sometimes', 'nullable', 'string'],
        ]);

        $transaction = DB::transaction(function () use ($transaction, $validated, $request): Transaction {
            $oldStatus = $transaction->status;
            $newStatus = $validated['status'] ?? $oldStatus;
            $branch = $transaction->branch_id ? Branch::query()->find($transaction->branch_id) : null;

            if ($branch && in_array($oldStatus, ['completed', 'paid'], true) && $newStatus === 'cancelled') {
                foreach ($transaction->items as $item) {
                    if ($item->product_id && ($product = Product::query()->find($item->product_id))) {
                        BranchStock::adjust(
                            $branch,
                            $product,
                            (int) $item->quantity,
                            $request->user()->id,
                            'sale_cancel',
                            'Pembatalan '.$transaction->invoice_number,
                        );
                    }
                }
                $validated['stock_processed'] = false;
            } elseif ($branch && $oldStatus === 'cancelled' && in_array($newStatus, ['completed', 'paid'], true)) {
                foreach ($transaction->items as $item) {
                    if ($item->product_id && ($product = Product::query()->find($item->product_id))) {
                        BranchStock::adjust(
                            $branch,
                            $product,
                            -(int) $item->quantity,
                            $request->user()->id,
                            'sale',
                            'Penjualan '.$transaction->invoice_number,
                        );
                    }
                }
                $validated['stock_processed'] = true;
            }

            if (isset($validated['paid_amount'])) {
                $validated['change_amount'] = max(0, (float) $validated['paid_amount'] - (float) $transaction->total);
            }

            if (isset($validated['discount']) || isset($validated['tax'])) {
                $discount = (float) ($validated['discount'] ?? $transaction->discount);
                $tax = (float) ($validated['tax'] ?? $transaction->tax);
                $newTotal = max(0, (float) $transaction->subtotal - $discount + $tax);
                $validated['total'] = $newTotal;

                $paidAmount = (float) ($validated['paid_amount'] ?? $transaction->paid_amount);
                $validated['change_amount'] = max(0, $paidAmount - $newTotal);
            }

            $transaction->update($validated);

            return $transaction;
        });

        return response()->json([
            'message' => 'Transaksi berhasil diperbarui.',
            'data' => $transaction->load(['user', 'customer', 'branch', 'items']),
        ]);
    }

    public function destroy(Request $request, string $transaction): JsonResponse
    {
        $transaction = $this->findTransaction($request, $transaction);

        DB::transaction(function () use ($transaction, $request): void {
            $branch = $transaction->branch_id ? Branch::query()->find($transaction->branch_id) : null;

            if ($branch && in_array($transaction->status, ['completed', 'paid'], true)) {
                foreach ($transaction->items as $item) {
                    if ($item->product_id && ($product = Product::query()->find($item->product_id))) {
                        BranchStock::adjust(
                            $branch,
                            $product,
                            (int) $item->quantity,
                            $request->user()->id,
                            'sale_cancel',
                            'Hapus transaksi '.$transaction->invoice_number,
                        );
                    }
                }
            }

            $transaction->delete();
        });

        return response()->json(['message' => 'Transaksi berhasil dihapus.']);
    }

    public function summary(Request $request): JsonResponse
    {
        $completed = Transaction::whereIn('status', ['completed', 'paid']);
        $this->applyScope($completed, $request);

        return response()->json([
            'data' => [
                'transaction_count' => (clone $completed)->count(),
                'gross_revenue' => (clone $completed)->sum('subtotal'),
                'discount' => (clone $completed)->sum('discount'),
                'net_revenue' => (clone $completed)->sum('total'),
                'today_revenue' => (clone $completed)->whereDate('created_at', now()->toDateString())->sum('total'),
            ],
        ]);
    }

    private function applyScope($query, Request $request): void
    {
        $user = $request->user();

        if (! $user || $user->role === 'admin') {
            return;
        }

        if (in_array($user->role, ['manager', 'staff'], true)) {
            $query->where('branch_id', $user->branch_id);

            return;
        }

        $query->whereHas('branch', fn ($branchQuery) => $branchQuery->where('business_id', $user->business_id));
    }

    private function findTransaction(Request $request, string $transaction): Transaction
    {
        $query = Transaction::query()->whereKey($transaction);
        $this->applyScope($query, $request);

        return $query->firstOrFail();
    }
}
