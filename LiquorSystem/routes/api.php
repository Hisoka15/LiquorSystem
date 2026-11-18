<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\BackupController;
use App\Http\Controllers\InventoryMovementController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\PurchaseController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\SaleController;
use App\Http\Controllers\UserController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);

    Route::get('products', [ProductController::class, 'index'])->middleware('permission:products.view');
    Route::get('products/{product}', [ProductController::class, 'show'])->middleware('permission:products.view');
    Route::post('products', [ProductController::class, 'store'])->middleware('permission:products.create');
    Route::match(['put', 'patch'], 'products/{product}', [ProductController::class, 'update'])->middleware('permission:products.update');
    Route::delete('products/{product}', [ProductController::class, 'destroy'])->middleware('permission:products.deactivate');

    Route::get('purchases', [PurchaseController::class, 'index'])->middleware('permission:purchases.view');
    Route::get('purchases/{purchase}', [PurchaseController::class, 'show'])->middleware('permission:purchases.view');
    Route::post('purchases', [PurchaseController::class, 'store'])->middleware('permission:purchases.create');

    Route::get('users', [UserController::class, 'index'])->middleware('permission:users.view');
    Route::post('users', [UserController::class, 'store'])->middleware('permission:users.create');
    Route::get('users/{user}', [UserController::class, 'show'])->middleware('permission:users.view');
    Route::match(['put', 'patch'], 'users/{user}', [UserController::class, 'update'])->middleware('permission:users.update');
    Route::delete('users/{user}', [UserController::class, 'destroy'])->middleware('permission:users.delete');

    Route::get('roles', [RoleController::class, 'index'])->middleware('permission:roles.view');
    Route::match(['put', 'patch'], 'roles/{role}', [RoleController::class, 'update'])->middleware('permission:roles.manage');

    Route::get('backups', [BackupController::class, 'index'])->middleware('permission:backups.manage');
    Route::post('backups', [BackupController::class, 'store'])->middleware('permission:backups.manage');
    Route::get('backups/{file}/download', [BackupController::class, 'download'])->middleware('permission:backups.manage');
    Route::delete('backups/{file}', [BackupController::class, 'destroy'])->middleware('permission:backups.manage');
    Route::post('backups/{file}/restore', [BackupController::class, 'restore'])->middleware('permission:backups.manage');

    Route::get('sales', [SaleController::class, 'index'])->middleware('permission:sales.view');
    Route::post('sales', [SaleController::class, 'store'])->name('sales.store')->middleware('permission:sales.create');
    Route::patch('sales/{sale}/cancel', [SaleController::class, 'cancel'])->middleware('permission:sales.cancel');

    Route::get('inventory-movements', [InventoryMovementController::class, 'index'])->middleware('permission:inventory.movements.view');
});
