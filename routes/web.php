<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\LoginController;
use App\Http\Controllers\SetupController;
use App\Http\Controllers\SalesController;
use App\Http\Controllers\ShiftController;
use App\Http\Controllers\DiscountApprovalController;
use App\Http\Controllers\StockController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\PosController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\StaffController;
use App\Http\Controllers\SupplierController;
use App\Models\User;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => auth()->check()
    ? redirect()->route('sale')
    : redirect()->route(User::query()->exists() ? 'login' : 'setup'))->name('home');

Route::get('/setup', [SetupController::class, 'show'])->name('setup');
Route::post('/setup', [SetupController::class, 'store']);

Route::group(['middleware'=>'guest'], function(){
    Route::get('/login', [LoginController::class, 'showLoginForm'])->name('login');
    Route::post('/login', [LoginController::class, 'login']);
});
Route::post('/logout', [LoginController::class, 'logout'])->middleware(['auth', 'active'])->name('logout');

Route::middleware(['auth', 'active'])->group(function () {
    Route::get('/profile', [ProfileController::class, 'show'])->name('profile.show');
    Route::put('/profile/password', [ProfileController::class, 'updatePassword'])->name('profile.password.update');
    Route::get('/sale', [PosController::class, 'sale'])->middleware('permission:sale.sell')->name('sale');
    Route::post('/sales', [SalesController::class, 'store'])->middleware('permission:sale.sell')->name('sales.store');
    Route::post('/sales/{sale}/void', [SalesController::class, 'void'])->middleware('permission:sales.void')->name('sales.void');
    Route::post('/sales/{sale}/refund', [SalesController::class, 'refund'])->middleware('permission:sales.refund')->name('sales.refund');
    Route::post('/shifts/open', [ShiftController::class, 'open'])->middleware('permission:sale.sell')->name('shifts.open');
    Route::post('/shifts/{shift}/close', [ShiftController::class, 'close'])->middleware('permission:sale.sell')->name('shifts.close');
    Route::post('/discounts/request', [DiscountApprovalController::class, 'request'])->middleware('permission:discount.request')->name('discounts.request');
    Route::post('/discounts/{discountApproval}/approve', [DiscountApprovalController::class, 'approve'])->middleware('permission:discount.approve')->name('discounts.approve');
    Route::post('/discounts/{discountApproval}/reject', [DiscountApprovalController::class, 'reject'])->middleware('permission:discount.approve')->name('discounts.reject');
    Route::post('/stock/receive', [StockController::class, 'receive'])->middleware('permission:stock.receive')->name('stock.receive');
    Route::post('/stock/adjust', [StockController::class, 'adjust'])->middleware('permission:stock.adjust')->name('stock.adjust');
    Route::get('/notifications', [NotificationController::class, 'index'])->middleware('permission:stock.view')->name('notifications.index');
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'markRead'])->middleware('permission:stock.view')->name('notifications.read');
    Route::get('/products', [ProductController::class, 'index'])->middleware('permission:products.view')->name('products.index');
    Route::get('/products/changes', [ProductController::class, 'changes'])->middleware('permission:sale.sell')->name('products.changes');
    Route::post('/products/import', [ProductController::class, 'import'])->middleware('permission:products.create')->name('products.import');
    Route::post('/products', [ProductController::class, 'store'])->middleware('permission:products.create')->name('products.store');
    Route::put('/products/{product}', [ProductController::class, 'update'])->middleware('permission:products.edit')->name('products.update');
    Route::post('/products/{product}/deactivate', [ProductController::class, 'deactivate'])->middleware('permission:products.edit')->name('products.deactivate');
    Route::post('/admin/staff', [StaffController::class, 'store'])->middleware('permission:staff.manage')->name('staff.store');
    Route::post('/admin/staff/{user}/active', [StaffController::class, 'setActive'])->middleware('permission:staff.manage')->name('staff.active');
    Route::post('/admin/staff/{user}/credentials', [StaffController::class, 'resetCredentials'])->middleware('permission:passwords.reset')->name('staff.credentials');
    Route::post('/admin/roles', [RoleController::class, 'store'])->middleware('permission:roles.manage')->name('roles.store');
    Route::put('/admin/roles/{role}', [RoleController::class, 'update'])->middleware('permission:roles.manage')->name('roles.update');
    Route::delete('/admin/roles/{role}', [RoleController::class, 'destroy'])->middleware('permission:roles.manage')->name('roles.destroy');
    Route::post('/categories', [CategoryController::class, 'store'])->middleware('permission:products.create')->name('categories.store');
    Route::put('/admin/staff/{user}', [StaffController::class, 'update'])->middleware('permission:staff.manage')->name('staff.update');
    Route::patch('/admin/staff/{user}/pin', [StaffController::class, 'resetPin'])->middleware('permission:staff.manage')->name('staff.pin.reset');
    Route::post('/suppliers', [SupplierController::class, 'store'])->middleware('permission:suppliers.manage')->name('suppliers.store');
    Route::put('/admin/settings', [AdminController::class, 'updateSettings'])->middleware('permission:settings.manage')->name('admin.settings.update');
});


Route::get('/admin/reports/export', [AdminController::class, 'exportReport'])->name('admin.reports.export')->middleware(['auth', 'active', 'permission:reports.view']);
Route::get('/admin/dashboard', [AdminController::class, 'index'])
    ->defaults('section', 'dashboard')
    ->name('admin.dashboard')
    ->middleware(['auth', 'active', 'permission:dashboard.view|products.view|reports.view|staff.manage|settings.manage|discount.approve|sales.view_all|sales.void|sales.refund|suppliers.manage|activity.view|roles.manage|stock.view']);
Route::get('/admin/{section?}/{tab?}', [AdminController::class, 'index'])->name('admin')->middleware(['auth', 'active', 'permission:dashboard.view|products.view|reports.view|staff.manage|settings.manage|discount.approve|sales.view_all|sales.void|sales.refund|suppliers.manage|activity.view|roles.manage|stock.view']);
Route::inertia('/owner', 'admin/OwnerPage')->name('owner')->middleware(['auth', 'active', 'permission:settings.manage']);
