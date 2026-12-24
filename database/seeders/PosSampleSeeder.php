<?php

namespace Database\Seeders;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Category;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Stock;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class PosSampleSeeder extends Seeder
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

        $categoryNames = ['Minuman', 'Makanan', 'Snack', 'Bahan & Kemasan'];
        $categories = [];

        foreach ($categoryNames as $name) {
            $categories[$name] = Category::updateOrCreate(
                ['slug' => Str::slug($name)],
                ['name' => $name],
            );
        }

        $products = [
            ['sku' => 'MNM-001', 'name' => 'Kopi Susu Gula Aren', 'category' => 'Minuman', 'price' => 22000, 'stock' => 40, 'min_stock' => 10],
            ['sku' => 'MNM-002', 'name' => 'Americano Ice', 'category' => 'Minuman', 'price' => 18000, 'stock' => 35, 'min_stock' => 10],
            ['sku' => 'MNM-003', 'name' => 'Matcha Latte', 'category' => 'Minuman', 'price' => 26000, 'stock' => 25, 'min_stock' => 8],
            ['sku' => 'MKN-001', 'name' => 'Croissant Butter', 'category' => 'Makanan', 'price' => 24000, 'stock' => 18, 'min_stock' => 5],
            ['sku' => 'MKN-002', 'name' => 'Nasi Goreng Spesial', 'category' => 'Makanan', 'price' => 32000, 'stock' => 20, 'min_stock' => 5],
            ['sku' => 'SNK-001', 'name' => 'Kentang Goreng', 'category' => 'Snack', 'price' => 16000, 'stock' => 30, 'min_stock' => 8],
            ['sku' => 'KOP-001', 'name' => 'Kopi Arabika 250g', 'category' => 'Bahan & Kemasan', 'price' => 65000, 'stock' => 3, 'min_stock' => 10],
            ['sku' => 'SUS-014', 'name' => 'Susu Oat Barista 1L', 'category' => 'Bahan & Kemasan', 'price' => 42000, 'stock' => 4, 'min_stock' => 12],
            ['sku' => 'KMS-008', 'name' => 'Cup Dingin 16oz (Pack)', 'category' => 'Bahan & Kemasan', 'price' => 28000, 'stock' => 2, 'min_stock' => 8],
        ];

        foreach ($products as $item) {
            Product::updateOrCreate(
                ['sku' => $item['sku']],
                [
                    'category_id' => $categories[$item['category']]->id,
                    'name' => $item['name'],
                    'price' => $item['price'],
                    'stock' => $item['stock'],
                    'min_stock' => $item['min_stock'],
                    'is_active' => true,
                ],
            );
        }

        Customer::updateOrCreate(
            ['phone' => '081234567890'],
            [
                'name' => 'Pelanggan Umum',
                'email' => null,
                'address' => null,
                'points' => 0,
            ],
        );

        $customer = Customer::where('phone', '081234567890')->first();
        $admin = User::where('email', 'admin@gmail.com')->first();

        foreach (Product::all() as $product) {
            if (Stock::where('product_id', $product->id)->exists()) {
                continue;
            }

            Stock::create([
                'product_id' => $product->id,
                'branch_id' => $branch->id,
                'user_id' => $admin?->id,
                'quantity' => $product->stock,
                'stock_before' => 0,
                'stock_after' => $product->stock,
            ]);
        }

        $kopi = Product::where('sku', 'MNM-001')->first();
        $nasi = Product::where('sku', 'MKN-002')->first();

        if ($kopi && $nasi && $admin) {
            $this->seedTransaction(
                'INV-20261224-001',
                $admin,
                $branch,
                $customer,
                'qris',
                [
                    ['product' => $kopi, 'quantity' => 2],
                    ['product' => $nasi, 'quantity' => 1],
                ],
            );

            $this->seedTransaction(
                'INV-20261224-002',
                $admin,
                $branch,
                $customer,
                'cash',
                [
                    ['product' => $kopi, 'quantity' => 1],
                ],
                'completed',
            );
        }
    }

    /**
     * Seed a sample transaction and its line items.
     *
     * @param array<int, array{product: Product, quantity: int}> $items
     */
    private function seedTransaction(
        string $invoiceNumber,
        User $user,
        Branch $branch,
        ?Customer $customer,
        string $paymentMethod,
        array $items,
        string $status = 'completed',
    ): void {
        $subtotal = collect($items)->sum(
            fn (array $item): float => (float) $item['product']->price * $item['quantity'],
        );

        $transaction = Transaction::updateOrCreate(
            ['invoice_number' => $invoiceNumber],
            [
                'user_id' => $user->id,
                'branch_id' => $branch->id,
                'customer_id' => $customer?->id,
                'payment_method' => $paymentMethod,
                'subtotal' => $subtotal,
                'discount' => 0,
                'tax' => 0,
                'total' => $subtotal,
                'paid_amount' => $subtotal,
                'change_amount' => 0,
                'status' => $status,
                'notes' => 'Data contoh dari PosSampleSeeder.',
            ],
        );

        $transaction->items()->delete();

        foreach ($items as $item) {
            $product = $item['product'];
            $quantity = $item['quantity'];

            $transaction->items()->create([
                'product_id' => $product->id,
                'product_name' => $product->name,
                'sku' => $product->sku,
                'price' => $product->price,
                'quantity' => $quantity,
                'subtotal' => (float) $product->price * $quantity,
            ]);
        }
    }
}
