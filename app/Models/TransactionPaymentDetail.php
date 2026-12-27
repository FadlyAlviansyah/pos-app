<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'transaction_id',
    'gateway',
    'gateway_reference',
    'checkout_token',
    'gateway_transaction_id',
    'gateway_status',
    'payment_type',
    'fraud_status',
    'settled_at',
    'expires_at',
    'raw_payload',
])]
class TransactionPaymentDetail extends Model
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
            'settled_at' => 'datetime',
            'expires_at' => 'datetime',
            'raw_payload' => 'array',
        ];
    }

    /**
     * Get the transaction that owns this payment detail.
     */
    public function transaction(): BelongsTo
    {
        return $this->belongsTo(Transaction::class);
    }
}
