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
}
