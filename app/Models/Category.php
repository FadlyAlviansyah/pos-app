<?php

namespace App\Models;

use App\Support\CascadesSoftDeletes;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable(['business_id', 'name', 'slug'])]
class Category extends Model
{
    use CascadesSoftDeletes, SoftDeletes;

    protected $appends = ['total_items'];

    /**
     * Get the combined product and service count.
     */
    public function getTotalItemsAttribute(): int
    {
        return (int) ($this->products_count ?? 0)
            + (int) ($this->services_count ?? 0);
    }

    /**
     * Get the business that owns the category.
     */
    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    /**
     * Get the products that belong to this category.
     */
    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    /**
     * Get the services in this category.
     */
    public function services(): HasMany
    {
        return $this->hasMany(Service::class);
    }

    protected function softDeleteChildren(): array
    {
        return ['products', 'services'];
    }
}
