<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('transactions', function (Blueprint $table): void {
            $table->string('payment_method', 32)->change();
            $table->string('status', 32)->default('pending')->change();
            $table->string('midtrans_order_id')->nullable()->unique()->after('invoice_number');
            $table->text('midtrans_snap_token')->nullable()->after('midtrans_order_id');
            $table->string('midtrans_transaction_id')->nullable()->after('midtrans_snap_token');
            $table->string('midtrans_status', 32)->nullable()->after('midtrans_transaction_id');
            $table->string('midtrans_payment_type', 32)->nullable()->after('midtrans_status');
            $table->string('midtrans_fraud_status', 32)->nullable()->after('midtrans_payment_type');
            $table->timestamp('midtrans_settlement_at')->nullable()->after('midtrans_fraud_status');
            $table->timestamp('payment_expired_at')->nullable()->after('midtrans_settlement_at');
            $table->boolean('stock_processed')->default(false)->after('payment_expired_at');
        });
    }

    public function down(): void
    {
        Schema::table('transactions', function (Blueprint $table): void {
            $table->dropColumn([
                'midtrans_order_id',
                'midtrans_snap_token',
                'midtrans_transaction_id',
                'midtrans_status',
                'midtrans_payment_type',
                'midtrans_fraud_status',
                'midtrans_settlement_at',
                'payment_expired_at',
                'stock_processed',
            ]);
        });
    }
};
