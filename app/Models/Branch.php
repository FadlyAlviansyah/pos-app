<?php

namespace App\Models;

use App\Support\CascadesSoftDeletes;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable(['business_id', 'code', 'name', 'address', 'phone', 'is_active'])]
class Branch extends Model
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
            'is_active' => 'boolean',
        ];
    }

    /**
     * Get the business that owns the branch.
     */
    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    /**
     * Get users assigned to this branch.
     */
    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    /**
     * Get transactions performed at this branch.
     */
    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class);
    }

    /**
     * Get stock balances for products at this branch.
     */
    public function stockBalances(): HasMany
    {
        return $this->hasMany(BranchStockBalance::class);
    }

    /**
     * Get stocks recorded at this branch.
     */
    public function stockMovements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    /**
     * Get the service bookings scheduled at this branch.
     */
    public function serviceBookings(): HasMany
    {
        return $this->hasMany(ServiceBooking::class);
    }

    protected function softDeleteChildren(): array
    {
        return [
            'users',
            'transactions',
            'stockBalances',
            'stockMovements',
            'serviceBookings',
        ];
    }
}
