<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Model;

class SoftDeleteAware
{
    /**
     * Restore a soft-deleted record or create a new one.
     *
     * @param  class-string<Model>  $modelClass
     * @param  array<string, mixed>  $attributes
     * @param  array<string, mixed>  $values
     */
    public static function restoreOrCreate(
        string $modelClass,
        array $attributes,
        array $values,
        bool $updateExisting = true,
    ): Model {
        $record = $modelClass::withTrashed()->where($attributes)->first();

        if (! $record) {
            return $modelClass::create([
                ...$attributes,
                ...$values,
            ]);
        }

        $wasTrashed = $record->trashed();

        if ($wasTrashed) {
            $record->restore();
        }

        if ($wasTrashed || $updateExisting) {
            $record->fill($values)->save();
        }

        return $record;
    }
}
