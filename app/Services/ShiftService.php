<?php

namespace App\Services;

use App\Models\Shift;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ShiftService
{
    public function __construct(private readonly ActivityLogger $activityLogger) {}

    public function open(User $cashier, float $openingCash = 0): Shift
    {
        if ($openingCash < 0) throw ValidationException::withMessages(['opening_cash' => 'Opening cash cannot be negative.']);

        return DB::transaction(function () use ($cashier, $openingCash) {
            User::query()->lockForUpdate()->findOrFail($cashier->id);
            $open = Shift::query()->where('cashier_id', $cashier->id)->whereNull('closed_at')->lockForUpdate()->exists();
            if ($open) throw ValidationException::withMessages(['shift' => 'This cashier already has an open shift.']);
            $shift = Shift::create(['cashier_id' => $cashier->id, 'opened_at' => now(), 'opening_cash' => $openingCash]);
            $this->activityLogger->log($cashier, 'shift.opened', $shift, null, ['opening_cash' => $openingCash]);

            return $shift;
        });
    }

    public function close(Shift $shift, User $cashier, float $countedCash): Shift
    {
        if ($countedCash < 0) throw ValidationException::withMessages(['counted_cash' => 'Counted cash cannot be negative.']);

        return DB::transaction(function () use ($shift, $cashier, $countedCash) {
            $shift = Shift::query()->lockForUpdate()->findOrFail($shift->id);
            if ($shift->cashier_id !== $cashier->id || $shift->closed_at) {
                throw ValidationException::withMessages(['shift' => 'This shift is not open for the current cashier.']);
            }
            $cashSales = (float) $shift->sales()->withSum(['payments as cash_paid' => fn ($q) => $q->where('method', 'cash')], 'amount')->get()->sum('cash_paid');
            $expectedCash = round((float) $shift->opening_cash + $cashSales, 2);
            $shift->update(['closed_at' => now(), 'counted_cash' => $countedCash, 'expected_cash' => $expectedCash]);
            $this->activityLogger->log($cashier, 'shift.closed', $shift, null, ['counted_cash' => $countedCash, 'expected_cash' => $expectedCash]);

            return $shift->refresh();
        });
    }

    public function expectedCash(Shift $shift): float
    {
        $cashPaid = (float) $shift->sales()->withSum(['payments as cash_paid' => fn ($q) => $q->where('method', 'cash')], 'amount')->get()->sum('cash_paid');

        return round((float) $shift->opening_cash + $cashPaid, 2);
    }
}
