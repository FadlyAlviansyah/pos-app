<?php

namespace App\Models;

use App\Support\CascadesSoftDeletes;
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
    'stock_processed',
    'points_redeemed',
    'points_earned',
    'points_awarded',
    'points_redeemed_refunded',
])]
class Transaction extends Model
{
    use CascadesSoftDeletes, SoftDeletes;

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
            'stock_processed' => 'boolean',
            'points_redeemed' => 'integer',
            'points_earned' => 'integer',
            'points_awarded' => 'boolean',
            'points_redeemed_refunded' => 'boolean',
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

    /**
     * Get the payment gateway details linked to this transaction.
     */
    public function paymentDetails(): HasMany
    {
        return $this->hasMany(TransactionPaymentDetail::class);
    }

    /**
     * Get the service bookings linked to this transaction.
     */
    public function serviceBookings(): HasMany
    {
        return $this->hasMany(ServiceBooking::class);
    }

    protected function softDeleteChildren(): array
    {
        return ['items', 'paymentDetails', 'serviceBookings'];
    }
}
