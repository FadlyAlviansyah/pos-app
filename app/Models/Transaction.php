<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'invoice_number',
    'user_id',
    'branch_id',
    'customer_id',
    'payment_method',
    'subtotal',
    'discount',
    'tax',
    'total',
    'paid_amount',
    'change_amount',
    'status',
    'notes',
    'midtrans_order_id',
    'midtrans_snap_token',
    'midtrans_transaction_id',
    'midtrans_status',
    'midtrans_payment_type',
    'midtrans_fraud_status',
    'midtrans_settlement_at',
    'payment_expired_at',
    'stock_processed',
])]
class Transaction extends Model
{
    use SoftDeletes;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'subtotal' => 'decimal:2',
            'discount' => 'decimal:2',
            'tax' => 'decimal:2',
            'total' => 'decimal:2',
            'paid_amount' => 'decimal:2',
            'change_amount' => 'decimal:2',
            'midtrans_settlement_at' => 'datetime',
            'payment_expired_at' => 'datetime',
            'stock_processed' => 'boolean',
        ];
    }

    /**
     * Get the cashier or admin who created the transaction.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the branch where the transaction occurred.
     */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /**
     * Get the customer associated with the transaction.
     */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    /**
     * Get the line items for the transaction.
     */
    public function items(): HasMany
    {
        return $this->hasMany(TransactionItem::class);
    }
}
