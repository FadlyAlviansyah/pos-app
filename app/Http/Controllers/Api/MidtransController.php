<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Customer;
use App\Models\Product;
use App\Models\ServiceBooking;
use App\Models\Transaction;
use App\Models\TransactionPaymentDetail;
use App\Support\BranchStock;
use App\Support\SoftDeleteAware;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Midtrans\Config;
use Midtrans\Snap;
use Midtrans\Transaction as MidtransTransaction;

class MidtransController extends Controller
{
    public function config(): JsonResponse
    {
        $clientKey = (string) config('midtrans.client_key');
        $serverKey = (string) config('midtrans.server_key');

        if ($clientKey === '' || $serverKey === '') {
            return response()->json([
                'message' => $clientKey === ''
                    ? 'MIDTRANS_CLIENT_KEY belum dikonfigurasi.'
                    : 'MIDTRANS_SERVER_KEY belum dikonfigurasi.',
            ], 503);
        }

        return response()->json([
            'data' => [
                'client_key' => $clientKey,
                'is_production' => (bool) config('midtrans.is_production'),
                'snap_url' => (bool) config('midtrans.is_production')
                    ? 'https://app.midtrans.com/snap/snap.js'
                    : 'https://app.sandbox.midtrans.com/snap/snap.js',
            ],
        ]);
    }

    public function createSnap(Request $request): JsonResponse
    {
        if ((string) config('midtrans.server_key') === '' ||
            (string) config('midtrans.client_key') === '') {
            return response()->json([
                'message' => 'Konfigurasi Midtrans belum lengkap. Isi MIDTRANS_SERVER_KEY dan MIDTRANS_CLIENT_KEY di file .env Laravel.',
            ], 503);
        }

        $branch = BranchStock::resolveBranch(
            $request->user(),
            $request->filled('branch_id') ? $request->integer('branch_id') : null,
        );

        $validated = $request->validate([
            'branch_id' => ['sometimes', 'nullable', 'exists:branches,id'],
            'customer_id' => ['nullable', 'exists:customers,id'],
            'points_redeemed' => ['sometimes', 'integer', 'min:0'],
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

        $result = DB::transaction(function () use ($validated, $request, $branch): array {
            $subtotal = 0;
            $itemDetails = [];
            $lineItems = [];
            $invoiceNumber = 'INV-'.now()->format('YmdHis').'-'.Str::upper(Str::random(4));

            foreach ($validated['items'] ?? [] as $input) {
                $product = Product::query()
                    ->whereKey($input['product_id'])
                    ->where('business_id', $branch->business_id)
                    ->firstOrFail();
                $quantity = (int) $input['quantity'];

                BranchStock::adjust(
                    $branch,
                    $product,
                    -$quantity,
                    $request->user()->id,
                    'sale',
                    'Penjualan '.$invoiceNumber,
                );

                $lineSubtotal = (float) $product->price * $quantity;
                $subtotal += $lineSubtotal;
                $itemDetails[] = [
                    'id' => (string) $product->id,
                    'price' => (int) round((float) $product->price),
                    'quantity' => $quantity,
                    'name' => Str::limit($product->name, 50, ''),
                ];
                $lineItems[] = [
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
                $itemDetails[] = [
                    'id' => 'BKG-'.$booking->id,
                    'price' => (int) round($remaining),
                    'quantity' => 1,
                    'name' => Str::limit('Pelunasan '.($booking->service?->name ?? 'Layanan'), 50, ''),
                ];
                $lineItems[] = [
                    'product_id' => null,
                    'product_name' => 'Pelunasan: '.($booking->service?->name ?? 'Layanan'),
                    'sku' => 'BKG-'.$booking->id,
                    'price' => $remaining,
                    'quantity' => 1,
                    'subtotal' => $remaining,
                ];
                $bookingsToSettle[] = $booking;
            }

            $discount = 0.0;
            $pointsRedeemed = 0;
            $customer = null;

            if (! empty($validated['customer_id'])) {
                $customer = Customer::query()->lockForUpdate()->findOrFail($validated['customer_id']);
                $pointsRedeemed = min(
                    (int) ($validated['points_redeemed'] ?? 0),
                    (int) $customer->points,
                    (int) round($subtotal),
                );

                if ($pointsRedeemed > 0) {
                    $customer->decrement('points', $pointsRedeemed);
                }
                $discount = (float) $pointsRedeemed;
            } elseif (! empty($validated['points_redeemed'])) {
                abort(422, 'Pelanggan wajib dipilih untuk menukar poin.');
            }

            $branch->loadMissing('business');
            $taxRate = max(0, (float) ($branch->business?->tax_rate ?? 0));
            $taxRateLabel = rtrim(rtrim(number_format($taxRate, 2, '.', ''), '0'), '.');
            $taxableSubtotal = max(0, $subtotal - $discount);
            $tax = round($taxableSubtotal * ($taxRate / 100), 2);
            $total = $taxableSubtotal + $tax;

            if ($discount > 0) {
                $itemDetails[] = [
                    'id' => 'LOYALTY',
                    'price' => -(int) round($discount),
                    'quantity' => 1,
                    'name' => 'Penukaran Poin',
                ];
            }

            if ($tax > 0) {
                $itemDetails[] = [
                    'id' => 'TAX',
                    'price' => (int) round($tax),
                    'quantity' => 1,
                    'name' => 'Pajak '.$taxRateLabel.'%',
                ];
            }

            $orderId = 'POS-'.$invoiceNumber;

            $transaction = Transaction::create([
                'invoice_number' => $invoiceNumber,
                'user_id' => $request->user()->id,
                'customer_id' => $validated['customer_id'] ?? null,
                'branch_id' => $branch->id,
                'payment_method' => 'midtrans',
                'subtotal' => $subtotal,
                'discount' => $discount,
                'tax' => $tax,
                'total' => $total,
                'paid_amount' => 0,
                'change_amount' => 0,
                'status' => 'pending',
                'stock_processed' => true,
                'points_redeemed' => $pointsRedeemed,
            ]);

            $paymentDetail = SoftDeleteAware::restoreOrCreate(
                TransactionPaymentDetail::class,
                [
                    'gateway' => 'midtrans',
                    'gateway_reference' => $orderId,
                ],
                [
                    'transaction_id' => $transaction->id,
                    'gateway_status' => 'pending',
                    'expires_at' => now()->addHour(),
                ],
            );

            foreach ($lineItems as $item) {
                $transaction->items()->create($item);
            }

            foreach ($bookingsToSettle as $booking) {
                $booking->update(['transaction_id' => $transaction->id]);
            }

            $payer = $request->user();
            $customerName = $customer?->name ?: $payer->name;
            $nameParts = preg_split('/\s+/', trim((string) $customerName), 2) ?: [];
            $firstName = Str::limit($nameParts[0] ?: 'Pelanggan', 20, '');
            $lastName = Str::limit($nameParts[1] ?? '', 20, '');

            $params = [
                'transaction_details' => [
                    'order_id' => $orderId,
                    'gross_amount' => (int) round($total),
                ],
                'item_details' => $itemDetails,
                'customer_details' => [
                    'first_name' => $firstName,
                    'last_name' => $lastName,
                    'email' => $customer?->email ?: $payer->email ?: 'customer@pos.test',
                    'phone' => $customer?->phone ?: '080000000000',
                ],
                'callbacks' => [
                    'finish' => Str::before((string) env('FRONTEND_URL', 'http://localhost:5173'), ',').'/checkout/result',
                ],
            ];

            $this->configureMidtrans();
            $snapToken = Snap::getSnapToken($params);
            $paymentDetail->update(['checkout_token' => $snapToken]);

            return [
                'transaction' => $transaction->fresh(['items', 'customer', 'branch']),
                'snap_token' => $snapToken,
            ];
        });

        return response()->json([
            'message' => 'Token pembayaran Midtrans berhasil dibuat.',
            'data' => [
                'transaction' => $result['transaction'],
                'snap_token' => $result['snap_token'],
            ],
        ], 201);
    }

    public function createBookingDpSnap(Request $request, ServiceBooking $booking): JsonResponse
    {
        if ((string) config('midtrans.server_key') === '' ||
            (string) config('midtrans.client_key') === '') {
            return response()->json([
                'message' => 'Konfigurasi Midtrans belum lengkap. Isi MIDTRANS_SERVER_KEY dan MIDTRANS_CLIENT_KEY di file .env Laravel.',
            ], 503);
        }

        if ($booking->status !== 'pending') {
            return response()->json([
                'message' => 'Pembayaran DP hanya dapat dilakukan untuk booking berstatus menunggu (pending).',
            ], 422);
        }

        $minDp = (int) ceil((float) $booking->price * 0.3);
        $maxDp = (int) round((float) $booking->price);

        $validated = $request->validate([
            'down_payment' => ['required', 'numeric', "min:{$minDp}", "max:{$maxDp}"],
        ], [
            'down_payment.min' => 'DP minimal adalah 30% (Rp '.number_format($minDp, 0, ',', '.').').',
            'down_payment.max' => 'DP tidak boleh melebihi harga layanan.',
        ]);

        $booking->loadMissing(['customer', 'service', 'branch']);
        $downPayment = (int) round((float) $validated['down_payment']);

        $result = DB::transaction(function () use ($request, $booking, $downPayment): array {
            $invoiceNumber = 'DP-'.$booking->id.'-'.now()->format('YmdHis').'-'.Str::upper(Str::random(4));
            $orderId = 'BKG-DP-'.$booking->id.'-'.now()->format('YmdHis').'-'.Str::upper(Str::random(4));

            $transaction = Transaction::create([
                'invoice_number' => $invoiceNumber,
                'user_id' => $request->user()->id,
                'customer_id' => $booking->customer_id,
                'branch_id' => $booking->branch_id,
                'payment_method' => 'midtrans',
                'subtotal' => $downPayment,
                'discount' => 0,
                'tax' => 0,
                'total' => $downPayment,
                'paid_amount' => 0,
                'change_amount' => 0,
                'status' => 'pending',
                'stock_processed' => false,
                'notes' => 'DP Booking #'.$booking->id.' ('.($booking->service?->name ?? 'Layanan').')',
            ]);

            $paymentDetail = SoftDeleteAware::restoreOrCreate(
                TransactionPaymentDetail::class,
                [
                    'gateway' => 'midtrans',
                    'gateway_reference' => $orderId,
                ],
                [
                    'transaction_id' => $transaction->id,
                    'gateway_status' => 'pending',
                    'expires_at' => now()->addHour(),
                ],
            );

            $booking->update(['transaction_id' => $transaction->id]);

            $payer = $request->user();
            $customer = $booking->customer;
            $customerName = $customer?->name ?: $payer->name;
            $nameParts = preg_split('/\s+/', trim((string) $customerName), 2) ?: [];
            $firstName = Str::limit($nameParts[0] ?: 'Pelanggan', 20, '');
            $lastName = Str::limit($nameParts[1] ?? '', 20, '');

            $params = [
                'transaction_details' => [
                    'order_id' => $orderId,
                    'gross_amount' => $downPayment,
                ],
                'item_details' => [
                    [
                        'id' => 'BKG-DP-'.$booking->id,
                        'price' => $downPayment,
                        'quantity' => 1,
                        'name' => Str::limit('DP '.($booking->service?->name ?? 'Layanan'), 50, ''),
                    ],
                ],
                'customer_details' => [
                    'first_name' => $firstName,
                    'last_name' => $lastName,
                    'email' => $customer?->email ?: $payer->email ?: 'customer@pos.test',
                    'phone' => $customer?->phone ?: '080000000000',
                ],
            ];

            $this->configureMidtrans();
            $snapToken = Snap::getSnapToken($params);
            $paymentDetail->update(['checkout_token' => $snapToken]);

            return [
                'transaction' => $transaction->fresh(['customer', 'branch']),
                'snap_token' => $snapToken,
            ];
        });

        return response()->json([
            'message' => 'Token pembayaran DP Midtrans berhasil dibuat.',
            'data' => [
                'transaction' => $result['transaction'],
                'snap_token' => $result['snap_token'],
            ],
        ], 201);
    }

    public function status(Request $request, Transaction $transaction): JsonResponse
    {
        $paymentDetail = $transaction->paymentDetails()
            ->where('gateway', 'midtrans')
            ->latest('id')
            ->first();

        if (! $paymentDetail || ! $paymentDetail->gateway_reference) {
            return response()->json([
                'message' => 'Transaksi bukan transaksi Midtrans.',
                'data' => ['status' => $transaction->status],
            ], 422);
        }

        try {
            $this->configureMidtrans();
            $notification = MidtransTransaction::status($paymentDetail->gateway_reference);
            $this->applyMidtransStatus(
                $transaction,
                (array) $notification,
                (string) $paymentDetail->gateway_reference,
            );
            $transaction->refresh();
            $paymentDetail = $transaction->paymentDetails()
                ->where('gateway', 'midtrans')
                ->latest('id')
                ->firstOrFail();
        } catch (\Throwable $exception) {
            report($exception);

            return response()->json([
                'message' => 'Status Midtrans gagal diperiksa dari server.',
                'data' => [
                    'id' => $transaction->id,
                    'invoice_number' => $transaction->invoice_number,
                    'status' => $transaction->status,
                    'midtrans_status' => $paymentDetail->gateway_status,
                    'midtrans_payment_type' => $paymentDetail->payment_type,
                    'total' => $transaction->total,
                    'points_earned' => $transaction->points_earned,
                    'points_redeemed' => $transaction->points_redeemed,
                    'synced' => false,
                ],
            ], 502);
        }

        return response()->json([
            'data' => [
                'id' => $transaction->id,
                'invoice_number' => $transaction->invoice_number,
                'status' => $transaction->status,
                'midtrans_status' => $paymentDetail->gateway_status,
                'midtrans_payment_type' => $paymentDetail->payment_type,
                'total' => $transaction->total,
                'points_earned' => $transaction->points_earned,
                'points_redeemed' => $transaction->points_redeemed,
                'synced' => true,
            ],
        ]);
    }

    public function notification(Request $request): JsonResponse
    {
        $payload = $request->all();
        $orderId = (string) ($payload['order_id'] ?? '');
        $statusCode = (string) ($payload['status_code'] ?? '');
        $grossAmount = (string) ($payload['gross_amount'] ?? '');
        $signatureKey = (string) ($payload['signature_key'] ?? '');
        $serverKey = (string) config('midtrans.server_key');

        $expectedSignature = hash('sha512', $orderId.$statusCode.$grossAmount.$serverKey);

        if ($serverKey === '' || ! hash_equals($expectedSignature, $signatureKey)) {
            return response()->json(['message' => 'Invalid signature.'], 403);
        }

        $paymentDetail = TransactionPaymentDetail::where('gateway', 'midtrans')
            ->where('gateway_reference', $orderId)
            ->first();

        if (! $paymentDetail || ! $paymentDetail->transaction) {
            return response()->json(['message' => 'Transaksi tidak ditemukan.'], 404);
        }

        $this->applyMidtransStatus(
            $paymentDetail->transaction,
            $payload,
            (string) $paymentDetail->gateway_reference,
        );

        return response()->json(['message' => 'Notifikasi diproses.']);
    }

    private function configureMidtrans(): void
    {
        Config::$serverKey = (string) config('midtrans.server_key');
        Config::$clientKey = (string) config('midtrans.client_key');
        Config::$isProduction = (bool) config('midtrans.is_production');
        Config::$isSanitized = true;
        Config::$is3ds = true;
    }

    private function applyMidtransStatus(
        Transaction $transaction,
        array $payload,
        string $gatewayReference,
    ): void {
        DB::transaction(function () use ($transaction, $payload, $gatewayReference): void {
            $locked = Transaction::whereKey($transaction->id)->lockForUpdate()->firstOrFail();
            $paymentDetail = $locked->paymentDetails()
                ->where('gateway', 'midtrans')
                ->where('gateway_reference', $gatewayReference)
                ->lockForUpdate()
                ->firstOrFail();

            $midtransStatus = (string) ($payload['transaction_status'] ?? '');
            $fraudStatus = (string) ($payload['fraud_status'] ?? '');
            $paymentType = (string) ($payload['payment_type'] ?? '');

            $mappedStatus = match ($midtransStatus) {
                'capture' => $fraudStatus === 'accept' ? 'paid' : 'pending',
                'settlement' => 'paid',
                'pending' => 'pending',
                'deny', 'failure' => 'failed',
                'cancel' => 'cancelled',
                'expire', 'expired' => 'expired',
                default => $locked->status,
            };

            $grossAmount = (float) ($payload['gross_amount'] ?? $locked->total);

            if (abs($grossAmount - (float) $locked->total) > 0.01) {
                report('Midtrans gross_amount tidak cocok untuk transaksi '.$locked->id);

                return;
            }

            $paymentDetail->fill([
                'gateway_transaction_id' => $payload['transaction_id'] ?? $paymentDetail->gateway_transaction_id,
                'gateway_status' => $midtransStatus,
                'payment_type' => $paymentType ?: $paymentDetail->payment_type,
                'fraud_status' => $fraudStatus ?: $paymentDetail->fraud_status,
                'raw_payload' => $payload,
            ]);

            $locked->status = $mappedStatus;

            if ($mappedStatus === 'paid') {
                $locked->paid_amount = $grossAmount;
                $locked->change_amount = 0;
                $paymentDetail->settled_at = now();

                if (str_starts_with($gatewayReference, 'BKG-DP-')) {
                    ServiceBooking::query()
                        ->where('transaction_id', $locked->id)
                        ->update([
                            'down_payment' => (int) round($grossAmount),
                            'status' => 'confirmed',
                        ]);
                } elseif (str_starts_with($gatewayReference, 'POS-')) {
                    ServiceBooking::query()
                        ->where('transaction_id', $locked->id)
                        ->whereIn('status', ['confirmed', 'in_progress'])
                        ->update([
                            'status' => 'completed',
                        ]);
                }

                if (! $locked->points_awarded && $locked->customer_id) {
                    $customer = Customer::query()->lockForUpdate()->find($locked->customer_id);

                    if ($customer) {
                        $pointsEarned = (int) floor((float) $locked->subtotal / 1000) * 10;

                        if ($pointsEarned > 0) {
                            $customer->increment('points', $pointsEarned);
                        }

                        $locked->points_earned = $pointsEarned;
                        $locked->points_awarded = true;
                    }
                }
            }

            if (in_array($mappedStatus, ['cancelled', 'failed', 'expired'], true)) {
                if ($locked->customer_id) {
                    $customer = Customer::query()->lockForUpdate()->find($locked->customer_id);

                    if ($customer) {
                        if ($locked->points_awarded && $locked->points_earned > 0) {
                            $customer->decrement('points', min(
                                (int) $locked->points_earned,
                                (int) $customer->points,
                            ));
                            $locked->points_awarded = false;
                            $locked->points_earned = 0;
                        }

                        if ($locked->points_redeemed > 0 && ! $locked->points_redeemed_refunded) {
                            $customer->increment('points', (int) $locked->points_redeemed);
                            $locked->points_redeemed_refunded = true;
                        }
                    }
                }
            }

            if (in_array($mappedStatus, ['cancelled', 'failed', 'expired'], true) && $locked->stock_processed) {
                $branch = $locked->branch_id ? Branch::query()->find($locked->branch_id) : null;

                if ($branch) {
                    foreach ($locked->items as $item) {
                        if ($item->product_id && ($product = Product::query()->find($item->product_id))) {
                            BranchStock::adjust(
                                $branch,
                                $product,
                                (int) $item->quantity,
                                $locked->user_id,
                                'sale_cancel',
                                'Pembatalan Midtrans '.$locked->invoice_number,
                            );
                        }
                    }
                }
                $locked->stock_processed = false;
            }

            $locked->save();
            $paymentDetail->save();
        });

        $transaction->refresh();
    }
}
