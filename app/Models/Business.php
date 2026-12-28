<?php

namespace App\Models;

use App\Support\CascadesSoftDeletes;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable(['name', 'slug', 'email', 'phone', 'address', 'logo', 'status', 'tax_rate'])]
class Business extends Model
{
    use CascadesSoftDeletes, SoftDeletes;

    /**
     * Get the branches that belong to the business.
     */
    public function branches(): HasMany
    {
        return $this->hasMany(Branch::class);
    }

    /**
     * Get the users that belong to the business.
     */
    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function categories(): HasMany
    {
        return $this->hasMany(Category::class);
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    public function customers(): HasMany
    {
        return $this->hasMany(Customer::class);
    }

    /**
     * Get the service bookings that belong to the business.
     */
    public function serviceBookings(): HasMany
    {
        return $this->hasMany(ServiceBooking::class);
    }

    /**
     * Get the services offered by the business.
     */
    public function services(): HasMany
    {
        return $this->hasMany(Service::class);
    }

    public function stockBalances(): HasMany
    {
        return $this->hasMany(BranchStockBalance::class);
    }

    public function stockMovements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    protected function softDeleteChildren(): array
    {
        return [
            'branches',
            'users',
            'categories',
            'products',
            'customers',
            'serviceBookings',
            'services',
            'stockBalances',
            'stockMovements',
        ];
    }
}
