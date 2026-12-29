<?php

namespace Database\Seeders;

use App\Models\Branch;
use App\Models\BranchStockBalance;
use App\Models\Business;
use App\Models\Category;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Service;
use App\Models\ServiceBooking;
use App\Models\StockMovement;
use App\Models\Transaction;
use App\Models\TransactionPaymentDetail;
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
        $this->seedProductBusiness();
        $this->seedServiceBusiness();
    }

    private function seedProductBusiness(): void
    {
        $business = $this->updateOrCreateAndRestore(
            Business::class,
            ['slug' => 'kopi-kenangan'],
            [
                'name' => 'Kopi Kenangan',
                'status' => 'active',
                'tax_rate' => 10,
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

        $secondBranch = $this->updateOrCreateAndRestore(
            Branch::class,
            ['code' => 'BGR-02'],
            [
                'business_id' => $business->id,
                'name' => 'Cabang Bogor Barat',
                'is_active' => true,
            ],
        );

        $owner = $this->updateOrCreateAndRestore(
            User::class,
            ['email' => 'kopken@gmail.com'],
            [
                'name' => 'Owner Kopken',
                'business_id' => $business->id,
                'branch_id' => null,
                'role' => 'owner',
                'password' => Hash::make('kopken123'),
            ]
        );

        $manager1 = $this->updateOrCreateAndRestore(
            User::class,
            ['email' => 'kopken-bgr01@gmail.com'],
            [
                'name' => 'Manager Kopken BGR-01',
                'business_id' => $business->id,
                'branch_id' => $branch->id,
                'role' => 'manager',
                'password' => Hash::make('kopken-bgr01'),
            ]
        );

        $manager2 = $this->updateOrCreateAndRestore(
            User::class,
            ['email' => 'kopken-bgr02@gmail.com'],
            [
                'name' => 'Manager Kopken BGR-02',
                'business_id' => $business->id,
                'branch_id' => $secondBranch->id,
                'role' => 'manager',
                'password' => Hash::make('kopken-bgr02'),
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
            ['sku' => 'MNM-001', 'name' => 'Kopi Susu Gula Aren', 'category' => 'Minuman', 'price' => 22000, 'stock' => 40, 'second_stock' => 18, 'min_stock' => 10],
            ['sku' => 'MNM-002', 'name' => 'Americano Ice', 'category' => 'Minuman', 'price' => 18000, 'stock' => 35, 'second_stock' => 22, 'min_stock' => 10],
            ['sku' => 'MNM-003', 'name' => 'Matcha Latte', 'category' => 'Minuman', 'price' => 26000, 'stock' => 25, 'second_stock' => 6, 'min_stock' => 8],
            ['sku' => 'MKN-001', 'name' => 'Croissant Butter', 'category' => 'Makanan', 'price' => 24000, 'stock' => 18, 'second_stock' => 12, 'min_stock' => 5],
            ['sku' => 'MKN-002', 'name' => 'Nasi Goreng Spesial', 'category' => 'Makanan', 'price' => 32000, 'stock' => 20, 'second_stock' => 9, 'min_stock' => 5],
            ['sku' => 'SNK-001', 'name' => 'Kentang Goreng', 'category' => 'Snack', 'price' => 16000, 'stock' => 30, 'second_stock' => 15, 'min_stock' => 8],
            ['sku' => 'KOP-001', 'name' => 'Kopi Arabika 250g', 'category' => 'Bahan & Kemasan', 'price' => 65000, 'stock' => 3, 'second_stock' => 14, 'min_stock' => 10],
            ['sku' => 'SUS-014', 'name' => 'Susu Oat Barista 1L', 'category' => 'Bahan & Kemasan', 'price' => 42000, 'stock' => 4, 'second_stock' => 2, 'min_stock' => 12],
            ['sku' => 'KMS-008', 'name' => 'Cup Dingin 16oz (Pack)', 'category' => 'Bahan & Kemasan', 'price' => 28000, 'stock' => 2, 'second_stock' => 10, 'min_stock' => 8],
        ];

        $admin = User::where('email', 'admin@gmail.com')->first();

        foreach ($products as $item) {
            $product = $this->updateOrCreateAndRestore(
                Product::class,
                [
                    'business_id' => $business->id,
                    'sku' => $item['sku'],
                ],
                [
                    'category_id' => $categories[$item['category']]->id,
                    'name' => $item['name'],
                    'price' => $item['price'],
                    'min_stock' => $item['min_stock'],
                    'is_active' => true,
                ],
            );

            $branchAllocations = [
                [$branch, $item['stock']],
                [$secondBranch, $item['second_stock']],
            ];

            foreach ($branchAllocations as [$targetBranch, $qty]) {
                BranchStockBalance::updateOrCreate(
                    [
                        'branch_id' => $targetBranch->id,
                        'product_id' => $product->id,
                    ],
                    [
                        'product_id' => $product->id,
                        'business_id' => $business->id,
                        'branch_id' => $targetBranch->id,
                        'quantity' => $qty,
                        'min_stock' => $item['min_stock'],
                    ],
                );

                if (! StockMovement::where('product_id', $product->id)
                    ->where('business_id', $business->id)
                    ->where('branch_id', $targetBranch->id)
                    ->exists()) {
                    StockMovement::create([
                        'product_id' => $product->id,
                        'business_id' => $business->id,
                        'branch_id' => $targetBranch->id,
                        'user_id' => $owner->id ?? $admin?->id,
                        'type' => 'in',
                        'quantity' => $qty,
                        'stock_before' => 0,
                        'stock_after' => $qty,
                        'notes' => 'Stok awal seeder',
                    ]);
                }
            }
        }

        $customer = $this->updateOrCreateAndRestore(
            Customer::class,
            ['phone' => '081224916688'],
            [
                'name' => 'Customer Kopken',
                'business_id' => $business->id,
                'email' => null,
                'address' => null,
                'points' => 0,
            ],
        );

        $kopi = Product::where('business_id', $business->id)->where('sku', 'MNM-001')->first();
        $nasi = Product::where('business_id', $business->id)->where('sku', 'MKN-002')->first();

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
                'tax_rate' => 10,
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
            ['email' => 'salon@gmail.com'],
            [
                'name' => 'Owner Salon Cantik',
                'business_id' => $business->id,
                'branch_id' => null,
                'role' => 'owner',
                'password' => Hash::make('salon123'),
            ],
        );

        $manager = $this->updateOrCreateAndRestore(
            User::class,
            ['email' => 'salon-sal01@gmail.com'],
            [
                'name' => 'Manager SAL-01',
                'business_id' => $business->id,
                'branch_id' => $branch->id,
                'role' => 'manager',
                'password' => Hash::make('salon-sal01'),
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

        $productCategory = $this->updateOrCreateAndRestore(
            Category::class,
            [
                'business_id' => $business->id,
                'slug' => 'produk-kecantikan',
            ],
            ['name' => 'Produk Kecantikan'],
        );

        $retailProducts = [
            ['sku' => 'SLN-001', 'name' => 'Shampoo Repair 250ml', 'price' => 85000, 'stock' => 24, 'min_stock' => 6],
            ['sku' => 'SLN-002', 'name' => 'Hair Serum 100ml', 'price' => 120000, 'stock' => 18, 'min_stock' => 5],
            ['sku' => 'SLN-003', 'name' => 'Face Wash Glow', 'price' => 65000, 'stock' => 20, 'min_stock' => 5],
            ['sku' => 'SLN-004', 'name' => 'Hand & Nail Cream', 'price' => 55000, 'stock' => 16, 'min_stock' => 4],
        ];

        foreach ($retailProducts as $item) {
            $product = $this->updateOrCreateAndRestore(
                Product::class,
                [
                    'business_id' => $business->id,
                    'sku' => $item['sku'],
                ],
                [
                    'category_id' => $productCategory->id,
                    'name' => $item['name'],
                    'price' => $item['price'],
                    'min_stock' => $item['min_stock'],
                    'is_active' => true,
                ],
            );

            BranchStockBalance::updateOrCreate(
                [
                    'branch_id' => $branch->id,
                    'product_id' => $product->id,
                ],
                [
                    'product_id' => $product->id,
                    'business_id' => $business->id,
                    'branch_id' => $branch->id,
                    'quantity' => $item['stock'],
                    'min_stock' => $item['min_stock'],
                ],
            );

            if (! StockMovement::where('product_id', $product->id)
                ->where('business_id', $business->id)
                ->where('branch_id', $branch->id)
                ->exists()) {
                StockMovement::create([
                    'product_id' => $product->id,
                    'business_id' => $business->id,
                    'branch_id' => $branch->id,
                    'user_id' => $owner->id,
                    'type' => 'in',
                    'quantity' => $item['stock'],
                    'stock_before' => 0,
                    'stock_after' => $item['stock'],
                    'notes' => 'Stok produk retail awal seeder',
                ]);
            }
        }

        $customer = $this->updateOrCreateAndRestore(
            Customer::class,
            ['phone' => '088290754539'],
            [
                'name' => 'Customer Salon',
                'business_id' => $business->id,
                'email' => null,
                'address' => null,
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
                'user_id' => $owner->id,
                'transaction_id' => null,
                'start_at' => $startAt,
                'end_at' => $startAt->copy()->addMinutes($service->duration_minutes),
                'price' => $service->price,
                'down_payment' => $service->price * 0.3,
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

        $this->seedPaymentDetail(
            $transaction,
            $invoiceNumber,
            $paymentMethod,
            $status,
        );
    }

    private function seedPaymentDetail(
        Transaction $transaction,
        string $invoiceNumber,
        string $paymentMethod,
        string $status,
    ): void {
        $isCompleted = $status === 'completed';
        $gateway = $paymentMethod === 'qris' ? 'midtrans' : $paymentMethod;
        $gatewayReference = $gateway === 'midtrans'
            ? 'MIDTRANS-'.$invoiceNumber
            : strtoupper($gateway).'-'.$invoiceNumber;

        $this->updateOrCreateAndRestore(
            TransactionPaymentDetail::class,
            [
                'gateway' => $gateway,
                'gateway_reference' => $gatewayReference,
            ],
            [
                'transaction_id' => $transaction->id,
                'checkout_token' => $gateway === 'midtrans'
                    ? 'checkout-'.$invoiceNumber
                    : null,
                'gateway_transaction_id' => $gateway === 'midtrans'
                    ? 'GW-'.$invoiceNumber
                    : $gatewayReference,
                'gateway_status' => $isCompleted
                    ? ($gateway === 'midtrans' ? 'settlement' : 'paid')
                    : 'pending',
                'payment_type' => $paymentMethod,
                'fraud_status' => $gateway === 'midtrans'
                    ? ($isCompleted ? 'accept' : 'pending')
                    : null,
                'settled_at' => $isCompleted ? now() : null,
                'expires_at' => $gateway === 'midtrans' ? now()->addHour() : null,
                'raw_payload' => [
                    'invoice_number' => $invoiceNumber,
                    'gateway' => $gateway,
                    'seeded' => true,
                ],
            ],
        );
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
