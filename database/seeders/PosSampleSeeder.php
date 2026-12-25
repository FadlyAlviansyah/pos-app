<?php

namespace Database\Seeders;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Category;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Service;
use App\Models\ServiceBooking;
use App\Models\Stock;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class PosSampleSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $business = $this->updateOrCreateAndRestore(
            Business::class,
            ['slug' => 'kopi-kenangan'],
            [
                'name' => 'Kopi Kenangan',
                'status' => 'active',
            ],
        );

        $branch = $this->updateOrCreateAndRestore(
            Branch::class,
            ['code' => 'BGR-01'],
            [
                'business_id' => $business->id,
                'name' => 'Cabang Bogor Kota',
                'is_active' => true,
            ],
        );

        $owner = $this->updateOrCreateAndRestore(
            User::class,
            ['email' => 'kopken@gmail.com'],
            [
                'name' => 'Owner Kopken',
                'business_id' => $business->id,
                'branch_id' => $branch->id,
                'role' => 'owner',
                'password' => Hash::make('kopken123'),
            ]
        );

        $categoryNames = ['Minuman', 'Makanan', 'Snack', 'Bahan & Kemasan'];
        $categories = [];

        foreach ($categoryNames as $name) {
            $categories[$name] = $this->updateOrCreateAndRestore(
                Category::class,
                [
                    'business_id' => $business->id,
                    'slug' => Str::slug($name),
                ],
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
            $this->updateOrCreateAndRestore(
                Product::class,
                [
                    'business_id' => $business->id,
                    'branch_id' => $branch->id,
                    'sku' => $item['sku'],
                ],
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

        $customer = $this->updateOrCreateAndRestore(
            Customer::class,
            ['phone' => '081234567890'],
            [
                'name' => 'Pelanggan Umum',
                'email' => null,
                'address' => null,
                'points' => 0,
            ],
        );

        $admin = User::where('email', 'admin@gmail.com')->first();

        foreach (Product::where('business_id', $business->id)
            ->where('branch_id', $branch->id)
            ->get() as $product) {
            if (Stock::where('product_id', $product->id)
                ->where('business_id', $business->id)
                ->where('branch_id', $branch->id)
                ->exists()) {
                continue;
            }

            Stock::create([
                'product_id' => $product->id,
                'business_id' => $business->id,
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

        $this->seedServiceBusiness();
    }

    private function seedServiceBusiness(): void
    {
        $business = $this->updateOrCreateAndRestore(
            Business::class,
            ['slug' => 'salon-cantik'],
            [
                'name' => 'Salon Cantik',
                'email' => 'hello@saloncantik.test',
                'phone' => '081234567891',
                'address' => 'Jl. Melati No. 10, Bogor',
                'status' => 'active',
            ],
        );

        $branch = $this->updateOrCreateAndRestore(
            Branch::class,
            ['code' => 'SAL-01'],
            [
                'business_id' => $business->id,
                'name' => 'Salon Cantik Bogor',
                'address' => 'Jl. Melati No. 10, Bogor',
                'phone' => '081234567891',
                'is_active' => true,
            ],
        );

        $owner = $this->updateOrCreateAndRestore(
            User::class,
            ['email' => 'owner@saloncantik.test'],
            [
                'name' => 'Owner Salon Cantik',
                'business_id' => $business->id,
                'branch_id' => $branch->id,
                'role' => 'owner',
                'password' => Hash::make('salon123'),
            ],
        );

        $category = $this->updateOrCreateAndRestore(
            Category::class,
            [
                'business_id' => $business->id,
                'slug' => 'perawatan-kecantikan',
            ],
            ['name' => 'Perawatan & Kecantikan'],
        );

        $services = [
            [
                'code' => 'SRV-001',
                'name' => 'Potong Rambut',
                'description' => 'Potong rambut untuk pria dan wanita.',
                'price' => 75000,
                'duration_minutes' => 60,
            ],
            [
                'code' => 'SRV-002',
                'name' => 'Creambath',
                'description' => 'Perawatan rambut dengan masker dan pijat kepala.',
                'price' => 150000,
                'duration_minutes' => 90,
            ],
            [
                'code' => 'SRV-003',
                'name' => 'Facial Glow',
                'description' => 'Pembersihan wajah dan perawatan glow.',
                'price' => 220000,
                'duration_minutes' => 90,
            ],
            [
                'code' => 'SRV-004',
                'name' => 'Manicure',
                'description' => 'Perawatan kuku, pemangkasan, dan polishing.',
                'price' => 90000,
                'duration_minutes' => 60,
            ],
        ];

        foreach ($services as $item) {
            $this->updateOrCreateAndRestore(
                Service::class,
                [
                    'business_id' => $business->id,
                    'code' => $item['code'],
                ],
                [
                    'category_id' => $category->id,
                    'name' => $item['name'],
                    'description' => $item['description'],
                    'price' => $item['price'],
                    'duration_minutes' => $item['duration_minutes'],
                    'is_active' => true,
                ],
            );
        }

        $customer = $this->updateOrCreateAndRestore(
            Customer::class,
            ['phone' => '081234567891'],
            [
                'name' => 'Pelanggan Salon',
                'email' => 'pelanggan.salon@example.test',
                'address' => 'Jl. Mawar No. 5, Bogor',
                'points' => 0,
            ],
        );

        $service = Service::where('business_id', $business->id)
            ->where('code', 'SRV-002')
            ->first();

        if (! $service) {
            return;
        }

        $startAt = now()->addDay()->setTime(10, 0);

        ServiceBooking::updateOrCreate(
            [
                'business_id' => $business->id,
                'branch_id' => $branch->id,
                'service_id' => $service->id,
                'notes' => 'Contoh booking dari PosSampleSeeder.',
            ],
            [
                'customer_id' => $customer->id,
                'employee_id' => $owner->id,
                'transaction_id' => null,
                'start_at' => $startAt,
                'end_at' => $startAt->copy()->addMinutes($service->duration_minutes),
                'price' => $service->price,
                'status' => 'confirmed',
            ],
        );
    }

    /**
     * Seed a sample transaction and its line items.
     *
     * @param  array<int, array{product: Product, quantity: int}>  $items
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

        $transaction = $this->updateOrCreateAndRestore(
            Transaction::class,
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

    /**
     * Update or create a record while including soft-deleted records.
     *
     * @param  class-string<Model>  $modelClass
     * @param  array<string, mixed>  $attributes
     * @param  array<string, mixed>  $values
     */
    private function updateOrCreateAndRestore(
        string $modelClass,
        array $attributes,
        array $values,
    ): Model {
        $record = $modelClass::withTrashed()->updateOrCreate($attributes, $values);

        if ($record->trashed()) {
            $record->restore();
        }

        return $record;
    }
}
