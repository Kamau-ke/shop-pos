<?php

namespace App\Services;

use App\Models\Payment;
use App\Models\Refund;
use App\Models\Sale;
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
            $expectedCash = $this->expectedCash($shift);
            $shift->update(['closed_at' => now(), 'counted_cash' => $countedCash, 'expected_cash' => $expectedCash]);
            $this->activityLogger->log($cashier, 'shift.closed', $shift, null, ['counted_cash' => $countedCash, 'expected_cash' => $expectedCash]);

            return $shift->refresh();
        });
    }

    /**
     * What should be in the drawer: opening float + cash taken - cash handed back in refunds.
     * Voided sales net to zero (their cash payment is offset by the void's refund), so they stay in both sums.
     */
    public function expectedCash(Shift $shift): float
    {
        $shiftSales = Sale::query()->where('shift_id', $shift->id)->select('id');
        $cashSaleIds = Payment::query()->where('method', 'cash')->select('sale_id');

        $cashIn = (float) Payment::query()->where('method', 'cash')->whereIn('sale_id', $shiftSales)->sum('amount');
        $cashOut = (float) Refund::query()
            ->whereIn('sale_id', $shiftSales)
            ->where(fn ($q) => $q->where('method', 'cash')
                ->orWhere(fn ($original) => $original->whereNull('method')->whereIn('sale_id', $cashSaleIds)))
            ->sum('total');

        return round((float) $shift->opening_cash + $cashIn - $cashOut, 2);
    }
}
