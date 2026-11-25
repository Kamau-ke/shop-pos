<?php

namespace App\Models;

use App\Enums\SaleStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Sale extends Model
{
    protected $fillable = [
        'shop_id',
        'cashier_id',
        'receipt_no',
        'subtotal',
        'discount',
        'total',
        'amount_tendered',
        'change',
        'status',
        'shift_id',
        'discount_approval_id',
        'vat_total',
        'idempotency_key',
    ];

    protected function casts(): array
    {
        return [
            'subtotal' => 'decimal:2',
            'discount' => 'decimal:2',
            'total' => 'decimal:2',
            'amount_tendered' => 'decimal:2',
            'change' => 'decimal:2',
            'vat_total' => 'decimal:2',
            'status' => SaleStatus::class,
        ];
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(shop::class);
    }

    public function cashier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cashier_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(SaleItem::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function shift(): BelongsTo { return $this->belongsTo(Shift::class); }
    public function discountApproval(): BelongsTo { return $this->belongsTo(DiscountApproval::class); }
    public function refunds(): HasMany { return $this->hasMany(Refund::class); }
}
