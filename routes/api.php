<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BranchController;
use App\Http\Controllers\Api\BusinessController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\MidtransController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ServiceBookingController;
use App\Http\Controllers\Api\ServiceController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\StockController;
use App\Http\Controllers\Api\TransactionController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

Route::get('/health', function () {
    return response()->json([
        'status' => 'ok',
        'app' => config('app.name'),
    ]);
});

Route::post('/payments/midtrans/notification', [MidtransController::class, 'notification']);

Route::prefix('auth')->group(function () {
    Route::post('/login', [AuthController::class, 'login']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
    });
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index']);
    Route::get('/payments/midtrans/config', [MidtransController::class, 'config']);
    Route::post('/payments/midtrans/snap', [MidtransController::class, 'createSnap']);
    Route::get('/payments/midtrans/status/{transaction}', [MidtransController::class, 'status']);
    Route::apiResource('categories', CategoryController::class);
    Route::get('/products', [ProductController::class, 'index']);
    Route::get('/products/{product}', [ProductController::class, 'show']);
    Route::middleware('role:admin,owner,manager')->group(function () {
        Route::post('/products', [ProductController::class, 'store']);
        Route::put('/products/{product}', [ProductController::class, 'update']);
        Route::patch('/products/{product}', [ProductController::class, 'update']);
        Route::delete('/products/{product}', [ProductController::class, 'destroy']);
    });
    Route::apiResource('services', ServiceController::class);
    Route::post('/service-bookings/{booking}/pay-dp', [ServiceBookingController::class, 'payDownPayment']);
    Route::post('/service-bookings/{booking}/pay-dp/snap', [MidtransController::class, 'createBookingDpSnap']);
    Route::apiResource('service-bookings', ServiceBookingController::class);
    Route::apiResource('customers', CustomerController::class);
    Route::get('/stocks/balances', [StockController::class, 'balances']);
    Route::get('/stocks', [StockController::class, 'index']);
    Route::get('/stocks/{stock}', [StockController::class, 'show']);
    Route::middleware('role:admin,owner,manager')->group(function () {
        Route::post('/stocks', [StockController::class, 'store']);
        Route::put('/stocks/{stock}', [StockController::class, 'update']);
        Route::patch('/stocks/{stock}', [StockController::class, 'update']);
        Route::delete('/stocks/{stock}', [StockController::class, 'destroy']);
    });
    Route::apiResource('users', UserController::class);
    Route::apiResource('businesses', BusinessController::class)
        ->middleware('role:admin');
    Route::get('/branches/businesses', [BranchController::class, 'businessOptions'])
        ->middleware('role:admin,owner');
    Route::apiResource('branches', BranchController::class);
    Route::apiResource('transactions', TransactionController::class);
    Route::get('/settings', [SettingController::class, 'show']);
    Route::put('/settings', [SettingController::class, 'update']);
    Route::get('/reports/summary', [TransactionController::class, 'summary']);
});
