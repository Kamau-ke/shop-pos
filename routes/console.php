<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::call(fn () => app(\App\Services\NotificationService::class)->checkExpiry())
    ->name('check-notification-expiry')
    ->dailyAt('00:15')
    ->withoutOverlapping();

Schedule::command('products:check-stock-cache')
    ->dailyAt('00:30')
    ->withoutOverlapping();
