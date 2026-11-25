<?php

namespace App\Http\Controllers;

use App\Models\Supplier;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class SupplierController extends Controller
{
    public function store(Request $request, ActivityLogger $activityLogger): RedirectResponse|JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:255'],
            'kra_pin' => ['nullable', 'string', 'max:32'],
        ]);

        $supplier = Supplier::create([
            ...$data,
            'shop_id' => $request->user()->shop_id,
            'created_by' => $request->user()->id,
        ]);

        $activityLogger->log($request->user(), 'supplier.created', $supplier, null, [
            'name' => $supplier->name,
            'phone' => $supplier->phone,
            'email' => $supplier->email,
        ]);

        $supplierData = [
            'id' => $supplier->id,
            'name' => $supplier->name,
            'phone' => $supplier->phone,
            'email' => $supplier->email,
            'products' => 0,
            'addedBy' => $request->user()->name,
        ];

        return $request->expectsJson()
            ? response()->json(['supplier' => $supplierData], 201)
            : redirect()->route('admin', ['section' => 'operations', 'tab' => 'suppliers']);
    }
}
