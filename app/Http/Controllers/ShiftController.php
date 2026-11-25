<?php

namespace App\Http\Controllers;

use App\Models\Shift;
use App\Services\ShiftService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ShiftController extends Controller
{
    public function open(Request $request, ShiftService $shifts): RedirectResponse|JsonResponse
    {
        $data = $request->validate(['opening_cash' => ['nullable', 'numeric', 'min:0']]);
        $shift = $shifts->open($request->user(), (float) ($data['opening_cash'] ?? 0));

        return $request->expectsJson() ? response()->json(['shift' => $shift], 201) : back()->with('openedShiftId', $shift->id);
    }

    public function close(Request $request, Shift $shift, ShiftService $shifts): RedirectResponse|JsonResponse
    {
        $data = $request->validate(['counted_cash' => ['required', 'numeric', 'min:0']]);
        $shift = $shifts->close($shift, $request->user(), (float) $data['counted_cash']);

        return $request->expectsJson() ? response()->json(['shift' => $shift]) : back()->with('closedShiftId', $shift->id);
    }
}
