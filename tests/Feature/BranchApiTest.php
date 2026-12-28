<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStockBalance;
use App\Models\Business;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BranchApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_add_customer_to_selected_business(): void
    {
        $business = Business::create([
            'name' => 'Bisnis Pelanggan',
            'slug' => 'bisnis-pelanggan',
            'status' => 'active',
        ]);

        Sanctum::actingAs(User::factory()->create([
            'business_id' => null,
            'role' => 'admin',
        ]));

        $this->postJson('/api/customers', [
            'business_id' => $business->id,
            'name' => 'Pelanggan Baru',
            'phone' => '089000000001',
            'email' => 'pelanggan@example.test',
            'address' => 'Alamat Test',
            'points' => 0,
        ])
            ->assertCreated()
            ->assertJsonPath('data.business_id', $business->id)
            ->assertJsonPath('data.name', 'Pelanggan Baru');

        $this->assertDatabaseHas('customers', [
            'business_id' => $business->id,
            'phone' => '089000000001',
        ]);
    }

    public function test_admin_can_load_all_branches(): void
    {
        $firstBusiness = Business::create([
            'name' => 'Bisnis Pertama',
            'slug' => 'bisnis-pertama',
            'status' => 'active',
        ]);
        $secondBusiness = Business::create([
            'name' => 'Bisnis Kedua',
            'slug' => 'bisnis-kedua',
            'status' => 'active',
        ]);

        Branch::create([
            'business_id' => $firstBusiness->id,
            'code' => 'BR-01',
            'name' => 'Cabang Pertama',
            'is_active' => true,
        ]);
        Branch::create([
            'business_id' => $secondBusiness->id,
            'code' => 'BR-02',
            'name' => 'Cabang Kedua',
            'is_active' => true,
        ]);

        Sanctum::actingAs(User::factory()->create([
            'business_id' => null,
            'role' => 'admin',
        ]));

        $this->getJson('/api/branches')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.name', 'Cabang Kedua')
            ->assertJsonPath('data.1.name', 'Cabang Pertama');
    }

    public function test_admin_can_load_products_for_a_selected_branch(): void
    {
        $business = Business::create([
            'name' => 'Bisnis Produk',
            'slug' => 'bisnis-produk',
            'status' => 'active',
        ]);
        $branch = Branch::create([
            'business_id' => $business->id,
            'code' => 'PROD-01',
            'name' => 'Cabang Produk',
            'is_active' => true,
        ]);
        $category = Category::create([
            'business_id' => $business->id,
            'name' => 'Minuman',
            'slug' => 'minuman',
        ]);
        $product = Product::create([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'sku' => 'PROD-001',
            'name' => 'Produk Cabang',
            'price' => 25000,
            'min_stock' => 5,
            'is_active' => true,
        ]);
        BranchStockBalance::create([
            'business_id' => $business->id,
            'branch_id' => $branch->id,
            'product_id' => $product->id,
            'quantity' => 12,
            'min_stock' => 5,
        ]);

        Sanctum::actingAs(User::factory()->create([
            'business_id' => null,
            'role' => 'admin',
        ]));

        $this->getJson('/api/products?branch_id='.$branch->id)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.sku', 'PROD-001')
            ->assertJsonPath('data.0.stock', 12);
    }

    public function test_owner_manager_and_staff_load_products_from_their_active_branch(): void
    {
        $business = Business::create([
            'name' => 'Bisnis POS Semua Role',
            'slug' => 'bisnis-pos-semua-role',
            'status' => 'active',
        ]);
        $branch = Branch::create([
            'business_id' => $business->id,
            'code' => 'POS-01',
            'name' => 'Cabang POS',
            'is_active' => true,
        ]);
        $category = Category::create([
            'business_id' => $business->id,
            'name' => 'Produk',
            'slug' => 'produk',
        ]);
        $product = Product::create([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'sku' => 'POS-001',
            'name' => 'Produk POS',
            'price' => 30000,
            'min_stock' => 5,
            'is_active' => true,
        ]);
        BranchStockBalance::create([
            'business_id' => $business->id,
            'branch_id' => $branch->id,
            'product_id' => $product->id,
            'quantity' => 20,
            'min_stock' => 5,
        ]);

        foreach (['owner', 'manager', 'staff'] as $role) {
            Sanctum::actingAs(User::factory()->create([
                'business_id' => $business->id,
                'branch_id' => in_array($role, ['manager', 'staff'], true) ? $branch->id : null,
                'role' => $role,
            ]));

            $url = $role === 'owner'
                ? '/api/products?branch_id='.$branch->id
                : '/api/products';

            $this->getJson($url)
                ->assertOk()
                ->assertJsonCount(1, 'data')
                ->assertJsonPath('data.0.sku', 'POS-001')
                ->assertJsonPath('data.0.stock', 20);
        }
    }

    public function test_authenticated_user_can_load_branch_users(): void
    {
        $business = Business::create([
            'name' => 'Bisnis Cabang',
            'slug' => 'bisnis-cabang',
            'status' => 'active',
        ]);
        $branch = Branch::create([
            'business_id' => $business->id,
            'code' => 'CABANG-01',
            'name' => 'Cabang Pertama',
            'is_active' => true,
        ]);
        Sanctum::actingAs(User::factory()->create([
            'business_id' => $business->id,
            'role' => 'owner',
        ]));
        $user = User::factory()->create([
            'business_id' => $business->id,
            'branch_id' => $branch->id,
            'role' => 'manager',
        ]);

        $this->getJson('/api/branches')
            ->assertOk()
            ->assertJsonPath('data.0.business.id', $business->id)
            ->assertJsonPath('data.0.users.0.id', $user->id)
            ->assertJsonPath('data.0.users_count', 1);

        $this->getJson('/api/branches/businesses')
            ->assertOk()
            ->assertJsonPath('data.0.id', $business->id);
    }

    public function test_owner_can_add_employee_to_branch(): void
    {
        $business = Business::create([
            'name' => 'Bisnis Karyawan',
            'slug' => 'bisnis-karyawan',
            'status' => 'active',
        ]);
        $branch = Branch::create([
            'business_id' => $business->id,
            'code' => 'KARYAWAN-01',
            'name' => 'Cabang Karyawan',
            'is_active' => true,
        ]);
        Sanctum::actingAs(User::factory()->create([
            'business_id' => $business->id,
            'role' => 'owner',
        ]));

        $this->postJson('/api/users', [
            'name' => 'Karyawan Baru',
            'email' => 'karyawan-baru@example.com',
            'password' => 'password123',
            'role' => 'staff',
            'business_id' => $business->id,
            'branch_id' => $branch->id,
        ])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Karyawan Baru')
            ->assertJsonPath('data.role', 'staff')
            ->assertJsonPath('data.business_id', $business->id)
            ->assertJsonPath('data.branch_id', $branch->id);

        $this->assertDatabaseHas('users', [
            'email' => 'karyawan-baru@example.com',
            'business_id' => $business->id,
            'branch_id' => $branch->id,
            'role' => 'staff',
        ]);
    }

    public function test_owner_can_create_branch_without_business_id(): void
    {
        $business = Business::create([
            'name' => 'Bisnis Owner',
            'slug' => 'bisnis-owner',
            'status' => 'active',
        ]);
        Sanctum::actingAs(User::factory()->create([
            'business_id' => $business->id,
            'role' => 'owner',
        ]));

        $this->postJson('/api/branches', [
            'code' => 'OWNER-01',
            'name' => 'Cabang Owner',
            'is_active' => true,
        ])
            ->assertCreated()
            ->assertJsonPath('data.business_id', $business->id);

        $this->assertDatabaseHas('branches', [
            'code' => 'OWNER-01',
            'business_id' => $business->id,
        ]);
    }

    public function test_manager_can_create_branch_without_business_id(): void
    {
        $business = Business::create([
            'name' => 'Bisnis Manager',
            'slug' => 'bisnis-manager',
            'status' => 'active',
        ]);
        Sanctum::actingAs(User::factory()->create([
            'business_id' => $business->id,
            'role' => 'manager',
        ]));

        $this->postJson('/api/branches', [
            'code' => 'MANAGER-01',
            'name' => 'Cabang Manager',
            'is_active' => true,
        ])
            ->assertCreated()
            ->assertJsonPath('data.business_id', $business->id);
    }

    public function test_branch_code_may_repeat_across_businesses(): void
    {
        $firstBusiness = Business::create([
            'name' => 'Bisnis Pertama',
            'slug' => 'bisnis-pertama',
            'status' => 'active',
        ]);
        $secondBusiness = Business::create([
            'name' => 'Bisnis Kedua',
            'slug' => 'bisnis-kedua',
            'status' => 'active',
        ]);
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));

        $this->postJson('/api/branches', [
            'business_id' => $firstBusiness->id,
            'code' => 'SAME-CODE',
            'name' => 'Cabang Pertama',
        ])
            ->assertCreated();

        $this->postJson('/api/branches', [
            'business_id' => $secondBusiness->id,
            'code' => 'SAME-CODE',
            'name' => 'Cabang Kedua',
        ])
            ->assertCreated();

        $this->assertDatabaseCount('branches', 2);
    }

    public function test_branch_code_must_be_unique_within_a_business(): void
    {
        $business = Business::create([
            'name' => 'Bisnis Duplikat',
            'slug' => 'bisnis-duplikat',
            'status' => 'active',
        ]);
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));

        $this->postJson('/api/branches', [
            'business_id' => $business->id,
            'code' => 'DUPLICATE',
            'name' => 'Cabang Pertama',
        ])
            ->assertCreated();

        $this->postJson('/api/branches', [
            'business_id' => $business->id,
            'code' => 'DUPLICATE',
            'name' => 'Cabang Kedua',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('code');
    }
}
