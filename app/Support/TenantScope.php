<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class TenantScope
{
    /**
     * Apply business and optional branch scope for a user.
     *
     * @param  Builder<*>  $query
     * @return Builder<*>
     */
    public static function apply(
        Builder $query,
        User $user,
        ?string $branchColumn = null,
    ): Builder {
        if ($user->role === 'admin') {
            return $query;
        }

        $query->where('business_id', $user->business_id);

        if (
            $branchColumn !== null
            && in_array($user->role, ['manager', 'staff'], true)
        ) {
            $query->where($branchColumn, $user->branch_id);
        }

        return $query;
    }
}
