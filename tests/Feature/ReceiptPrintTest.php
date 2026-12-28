<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Category;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReceiptPrintTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_can_load_original_transaction_for_receipt(): void
    {
        $business = Business::create([
            'name' => 'Toko Test',
            'slug' => 'toko-test',
            'status' => 'active',
        ]);
        $branch = Branch::create([
            'business_id' => $business->id,
            'code' => 'TST-01',
            'name' => 'Cabang Test',
            'is_active' => true,
        ]);
        $cashier = User::factory()->create([
            'business_id' => $business->id,
            'branch_id' => $branch->id,
            'role' => 'staff',
            'name' => 'Kasir Test',
        ]);
        $customer = Customer::create([
            'business_id' => $business->id,
            'name' => 'Pelanggan Test',
            'phone' => '08123456789',
            'points' => 0,
        ]);
        $category = Category::create([
            'business_id' => $business->id,
            'name' => 'Umum',
            'slug' => 'umum',
        ]);
        $product = Product::create([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'sku' => 'TST-001',
            'name' => 'Produk Test',
            'price' => 50000,
            'min_stock' => 5,
            'is_active' => true,
        ]);
        $transaction = Transaction::create([
            'invoice_number' => 'INV-RECEIPT-001',
            'user_id' => $cashier->id,
            'branch_id' => $branch->id,
            'customer_id' => $customer->id,
            'payment_method' => 'cash',
            'subtotal' => 100000,
            'discount' => 10000,
            'tax' => 9000,
            'total' => 99000,
            'paid_amount' => 100000,
            'change_amount' => 1000,
            'status' => 'completed',
        ]);
        $transaction->items()->create([
            'product_id' => $product->id,
            'product_name' => $product->name,
            'sku' => $product->sku,
            'price' => 50000,
            'quantity' => 2,
            'subtotal' => 100000,
        ]);

        Sanctum::actingAs($cashier);

        $this->getJson('/api/transactions/'.$transaction->id)
            ->assertOk()
            ->assertJsonPath('data.invoice_number', 'INV-RECEIPT-001')
            ->assertJsonPath('data.user.name', 'Kasir Test')
            ->assertJsonPath('data.branch.business.name', 'Toko Test')
            ->assertJsonPath('data.items.0.product_name', 'Produk Test')
            ->assertJsonPath('data.items.0.quantity', 2)
            ->assertJsonPath('data.subtotal', '100000.00')
            ->assertJsonPath('data.discount', '10000.00')
            ->assertJsonPath('data.tax', '9000.00')
            ->assertJsonPath('data.total', '99000.00')
            ->assertJsonPath('data.paid_amount', '100000.00')
            ->assertJsonPath('data.change_amount', '1000.00');
    }
}
