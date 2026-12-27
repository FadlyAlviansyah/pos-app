<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Model;

trait CascadesSoftDeletes
{
    protected static function bootCascadesSoftDeletes(): void
    {
        static::deleting(function (Model $model): void {
            if ($model->isForceDeleting()) {
                return;
            }

            foreach ($model->softDeleteChildren() as $relation) {
                $model->{$relation}()->get()->each(function (Model $child): void {
                    $child->delete();
                });
            }
        });

        static::restoring(function (Model $model): void {
            foreach ($model->softDeleteChildren() as $relation) {
                $query = $model->{$relation}();
                $related = $query->getRelated();

                $children = method_exists($related, 'restore')
                    ? $query->withTrashed()->get()
                    : $query->get();

                $children->each(function (Model $child): void {
                    if (method_exists($child, 'restore') && $child->trashed()) {
                        $child->restore();
                    }
                });
            }
        });
    }

    /**
     * @return array<int, string>
     */
    protected function softDeleteChildren(): array
    {
        return [];
    }
}
