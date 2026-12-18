<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json([
        'name' => config('app.name'),
        'status' => 'api_ready',
        'message' => 'POS Backend API is running.',
    ]);
});
