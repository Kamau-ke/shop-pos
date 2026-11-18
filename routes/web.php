<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\LoginController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'app')->name('home');

Route::inertia('/login', 'Login')->name('login');

Route::group(['middleware'=>'guest'], function(){
    Route::get('/login', [LoginController::class, 'showLoginForm'])->name('login');
    Route::post('/login', [LoginController::class, 'login']);
});


Route::get('/admin', [AdminController::class, 'index'])->name('admin');
Route::inertia('/owner', 'OwnerPage')->name('owner')->middleware('auth');
