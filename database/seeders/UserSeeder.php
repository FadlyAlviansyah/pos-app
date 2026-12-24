<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Business;
use App\Models\Branch;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $business = Business::updateOrCreate(
            ['slug' => 'pos-app'],
            [
                'name' => 'POS App',
                'email' => 'admin@gmail.com',
                'status' => 'active',
            ],
        );

        $branch = Branch::updateOrCreate(
            ['code' => 'MAIN'],
            [
                'business_id' => $business->id,
                'name' => 'Cabang Utama',
                'is_active' => true,
            ],
        );

        User::updateOrCreate(
            ['email' => 'admin@gmail.com'],
            [
                'name' => 'Admin',
                'role' => 'admin',
                'password' => Hash::make('admin123'),
                'business_id' => $business->id,
                'branch_id' => $branch->id,
            ],
        );
    }
}
