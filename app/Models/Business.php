<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable(['name', 'slug', 'email', 'phone', 'address', 'logo', 'status'])]
class Business extends Model
{
    use SoftDeletes;

    protected static function booted(): void
    {
        static::deleting(function (Business $business): void {
            $business->branches()->delete();
            $business->users()->delete();
        });
    }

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

    public function stocks(): HasMany
    {
        return $this->hasMany(Stock::class);
    }
}
