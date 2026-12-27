<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('transaction_payment_details', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('transaction_id')->constrained()->cascadeOnDelete();
            $table->string('gateway', 32);
            $table->string('gateway_reference')->nullable();
            $table->text('checkout_token')->nullable();
            $table->string('gateway_transaction_id')->nullable();
            $table->string('gateway_status', 32)->nullable();
            $table->string('payment_type', 32)->nullable();
            $table->string('fraud_status', 32)->nullable();
            $table->timestamp('settled_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->json('raw_payload')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['gateway', 'gateway_reference']);
            $table->index(['gateway', 'gateway_status']);
        });

        if (Schema::hasColumn('transactions', 'midtrans_order_id')) {
            DB::table('transactions')
                ->whereNotNull('midtrans_order_id')
                ->orderBy('id')
                ->chunkById(100, function (Collection $transactions): void {
                    $now = now();

                    DB::table('transaction_payment_details')->insert(
                        $transactions->map(function (object $transaction) use ($now): array {
                            return [
                                'transaction_id' => $transaction->id,
                                'gateway' => 'midtrans',
                                'gateway_reference' => $transaction->midtrans_order_id,
                                'checkout_token' => $transaction->midtrans_snap_token,
                                'gateway_transaction_id' => $transaction->midtrans_transaction_id,
                                'gateway_status' => $transaction->midtrans_status,
                                'payment_type' => $transaction->midtrans_payment_type,
                                'fraud_status' => $transaction->midtrans_fraud_status,
                                'settled_at' => $transaction->midtrans_settlement_at,
                                'expires_at' => $transaction->payment_expired_at,
                                'raw_payload' => null,
                                'created_at' => $now,
                                'updated_at' => $now,
                            ];
                        })->all(),
                    );
                }, 'id');

            Schema::table('transactions', function (Blueprint $table): void {
                $table->dropUnique(['midtrans_order_id']);
                $table->dropColumn([
                    'midtrans_order_id',
                    'midtrans_snap_token',
                    'midtrans_transaction_id',
                    'midtrans_status',
                    'midtrans_payment_type',
                    'midtrans_fraud_status',
                    'midtrans_settlement_at',
                    'payment_expired_at',
                ]);
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $legacyMigrationRan = DB::table('migrations')
            ->where('migration', '2026_12_24_220000_add_midtrans_fields_to_transactions_table')
            ->exists();

        if ($legacyMigrationRan) {
            Schema::table('transactions', function (Blueprint $table): void {
                $table->string('midtrans_order_id')->nullable()->unique()->after('invoice_number');
                $table->text('midtrans_snap_token')->nullable()->after('midtrans_order_id');
                $table->string('midtrans_transaction_id')->nullable()->after('midtrans_snap_token');
                $table->string('midtrans_status', 32)->nullable()->after('midtrans_transaction_id');
                $table->string('midtrans_payment_type', 32)->nullable()->after('midtrans_status');
                $table->string('midtrans_fraud_status', 32)->nullable()->after('midtrans_payment_type');
                $table->timestamp('midtrans_settlement_at')->nullable()->after('midtrans_fraud_status');
                $table->timestamp('payment_expired_at')->nullable()->after('midtrans_settlement_at');
            });

            DB::table('transaction_payment_details')
                ->where('gateway', 'midtrans')
                ->orderBy('transaction_id')
                ->orderByDesc('id')
                ->get()
                ->unique('transaction_id')
                ->each(function (object $detail): void {
                    DB::table('transactions')
                        ->where('id', $detail->transaction_id)
                        ->update([
                            'midtrans_order_id' => $detail->gateway_reference,
                            'midtrans_snap_token' => $detail->checkout_token,
                            'midtrans_transaction_id' => $detail->gateway_transaction_id,
                            'midtrans_status' => $detail->gateway_status,
                            'midtrans_payment_type' => $detail->payment_type,
                            'midtrans_fraud_status' => $detail->fraud_status,
                            'midtrans_settlement_at' => $detail->settled_at,
                            'payment_expired_at' => $detail->expires_at,
                        ]);
                });
        }

        Schema::dropIfExists('transaction_payment_details');
    }
};
