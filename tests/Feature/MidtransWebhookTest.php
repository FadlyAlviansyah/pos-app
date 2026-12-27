<?php

namespace Tests\Feature;

use App\Models\Transaction;
use App\Models\TransactionPaymentDetail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MidtransWebhookTest extends TestCase
{
    use RefreshDatabase;

    public function test_settlement_notification_marks_transaction_paid_and_is_idempotent(): void
    {
        config([
            'midtrans.server_key' => 'SB-test-server-key',
        ]);

        $user = User::factory()->create();
        $transaction = Transaction::create([
            'invoice_number' => 'INV-TEST-65000',
            'user_id' => $user->id,
            'payment_method' => 'midtrans',
            'subtotal' => 65000,
            'discount' => 0,
            'tax' => 0,
            'total' => 65000,
            'paid_amount' => 0,
            'change_amount' => 0,
            'status' => 'pending',
            'midtrans_status' => 'pending',
            'stock_processed' => true,
        ]);

        TransactionPaymentDetail::create([
            'transaction_id' => $transaction->id,
            'gateway' => 'midtrans',
            'gateway_reference' => 'POS-INV-TEST-65000',
            'gateway_status' => 'pending',
            'payment_type' => null,
            'fraud_status' => null,
        ]);

        $payload = [
            'order_id' => 'POS-INV-TEST-65000',
            'status_code' => '200',
            'gross_amount' => '65000.00',
            'transaction_status' => 'settlement',
            'payment_type' => 'qris',
            'transaction_id' => 'midtrans-test-transaction',
            'fraud_status' => 'accept',
        ];
        $payload['signature_key'] = hash(
            'sha512',
            $payload['order_id'].$payload['status_code'].$payload['gross_amount'].'SB-test-server-key',
        );

        $this->postJson('/api/payments/midtrans/notification', $payload)
            ->assertOk();

        $this->postJson('/api/payments/midtrans/notification', $payload)
            ->assertOk();

        $transaction->refresh();
        $paymentDetail = $transaction->paymentDetails()
            ->where('gateway', 'midtrans')
            ->firstOrFail();

        $this->assertSame('paid', $transaction->status);
        $this->assertSame('settlement', $paymentDetail->gateway_status);
        $this->assertSame('qris', $paymentDetail->payment_type);
        $this->assertSame('65000.00', $transaction->paid_amount);
    }

    public function test_invalid_signature_is_rejected(): void
    {
        config([
            'midtrans.server_key' => 'SB-test-server-key',
        ]);

        $this->postJson('/api/payments/midtrans/notification', [
            'order_id' => 'POS-UNKNOWN',
            'status_code' => '200',
            'gross_amount' => '65000.00',
            'signature_key' => 'invalid',
            'transaction_status' => 'settlement',
        ])
            ->assertForbidden();
    }
}
