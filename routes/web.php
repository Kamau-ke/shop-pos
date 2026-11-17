<?php

use App\Http\Controllers\AdminController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'app')->name('home');

Route::get('/admin', [AdminController::class, 'index'])->name('admin');
Route::inertia('/owner', 'OwnerPage')->name('owner');
