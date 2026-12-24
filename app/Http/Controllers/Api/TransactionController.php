<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\Transaction;
use App\Models\TransactionItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TransactionController extends Controller
{
    public function index(): JsonResponse
    {
        $transactions = Transaction::with(['user', 'customer', 'branch', 'items'])
            ->latest()
            ->get();

        return response()->json(['data' => $transactions]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'branch_id' => ['nullable', 'exists:branches,id'],
            'customer_id' => ['nullable', 'exists:customers,id'],
            'payment_method' => ['required', 'in:cash,qris,transfer,debit'],
            'discount' => ['sometimes', 'numeric', 'min:0'],
            'tax' => ['sometimes', 'numeric', 'min:0'],
            'paid_amount' => ['sometimes', 'numeric', 'min:0'],
            'status' => ['sometimes', 'in:completed,cancelled'],
            'notes' => ['nullable', 'string'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
        ]);

        $transaction = DB::transaction(function () use ($validated, $request): Transaction {
            $subtotal = 0;
            $items = [];

            foreach ($validated['items'] ?? [] as $input) {
                $product = Product::whereKey($input['product_id'])->lockForUpdate()->firstOrFail();
                $quantity = $input['quantity'];

                if (in_array($validated['status'] ?? 'completed', ['completed', 'paid'], true) && $product->stock < $quantity) {
                    abort(422, 'Stok '.$product->name.' tidak mencukupi.');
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

                if (in_array($validated['status'] ?? 'completed', ['completed', 'paid'], true)) {
                    $product->decrement('stock', $quantity);
                }
            }

            $discount = (float) ($validated['discount'] ?? 0);
            $tax = (float) ($validated['tax'] ?? 0);
            $total = max(0, $subtotal - $discount + $tax);
            $paid = (float) ($validated['paid_amount'] ?? $total);

            if ($paid < $total) {
                abort(422, 'Jumlah pembayaran tidak boleh kurang dari total.');
            }

            $transaction = Transaction::create([
                'invoice_number' => 'INV-'.now()->format('YmdHis').'-'.Str::upper(Str::random(4)),
                'user_id' => $request->user()->id,
                'branch_id' => $validated['branch_id'] ?? null,
                'customer_id' => $validated['customer_id'] ?? null,
                'payment_method' => $validated['payment_method'],
                'subtotal' => $subtotal,
                'discount' => $discount,
                'tax' => $tax,
                'total' => $total,
                'paid_amount' => $paid,
                'change_amount' => max(0, $paid - $total),
                'status' => $validated['status'] ?? 'completed',
                'notes' => $validated['notes'] ?? null,
            ]);

            foreach ($items as $item) {
                $transaction->items()->create($item);
            }

            return $transaction;
        });

        return response()->json([
            'message' => 'Transaksi berhasil dibuat.',
            'data' => $transaction->load(['user', 'customer', 'branch', 'items']),
        ], 201);
    }

    public function show(Transaction $transaction): JsonResponse
    {
        return response()->json(['data' => $transaction->load(['user', 'customer', 'branch', 'items'])]);
    }

    public function update(Request $request, Transaction $transaction): JsonResponse
    {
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

        $transaction = DB::transaction(function () use ($transaction, $validated): Transaction {
            $oldStatus = $transaction->status;
            $newStatus = $validated['status'] ?? $oldStatus;

            if (in_array($oldStatus, ['completed', 'paid'], true) && $newStatus === 'cancelled') {
                foreach ($transaction->items as $item) {
                    if ($item->product_id) {
                        Product::whereKey($item->product_id)->increment('stock', $item->quantity);
                    }
                }
            } elseif ($oldStatus === 'cancelled' && in_array($newStatus, ['completed', 'paid'], true)) {
                foreach ($transaction->items as $item) {
                    if ($item->product_id) {
                        $product = Product::whereKey($item->product_id)->lockForUpdate()->first();
                        if ($product && $product->stock < $item->quantity) {
                            abort(422, 'Stok '.$product->name.' tidak mencukupi.');
                        }
                        $product?->decrement('stock', $item->quantity);
                    }
                }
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

    public function destroy(Transaction $transaction): JsonResponse
    {
        DB::transaction(function () use ($transaction): void {
            if (in_array($transaction->status, ['completed', 'paid'], true)) {
                foreach ($transaction->items as $item) {
                    if ($item->product_id) {
                        Product::whereKey($item->product_id)->increment('stock', $item->quantity);
                    }
                }
            }

            $transaction->delete();
        });

        return response()->json(['message' => 'Transaksi berhasil dihapus.']);
    }

    public function summary(): JsonResponse
    {
        $completed = Transaction::whereIn('status', ['completed', 'paid']);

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
}
