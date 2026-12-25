<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\MidtransController;
use App\Http\Controllers\Api\BranchController;
use App\Http\Controllers\Api\BusinessController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ProductController;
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
    Route::apiResource('products', ProductController::class);
    Route::apiResource('services', ServiceController::class);
    Route::apiResource('customers', CustomerController::class);
    Route::apiResource('stocks', StockController::class);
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
