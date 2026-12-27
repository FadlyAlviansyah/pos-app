<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\Pivot;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'branch_id',
    'product_id',
    'stock',
    'min_stock',
])]
class BranchProduct extends Pivot
{
    use SoftDeletes;

    protected $table = 'branch_products';

    public $incrementing = true;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'stock' => 'integer',
            'min_stock' => 'integer',
        ];
    }

    /**
     * Get the branch that holds this stock record.
     */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /**
     * Get the product tracked by this stock record.
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
