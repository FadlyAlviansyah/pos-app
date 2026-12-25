<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable(['store_name', 'store_address', 'store_phone', 'tax_rate', 'receipt_footer'])]
class Setting extends Model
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
            'tax_rate' => 'decimal:2',
        ];
    }

    /**
     * Get or create the single store settings record.
     */
    public static function current(): self
    {
        $setting = self::withTrashed()->firstOrCreate(
            ['id' => 1],
            [
                'store_name' => config('app.name', 'POS App Store'),
                'tax_rate' => 0,
                'receipt_footer' => 'Terima kasih telah berbelanja!',
            ],
        );

        if ($setting->trashed()) {
            $setting->restore();
        }

        return $setting;
    }
}
