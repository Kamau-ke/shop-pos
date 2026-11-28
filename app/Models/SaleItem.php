<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SaleItem extends Model
{
    protected $fillable = [
        'sale_id',
        'product_id',
        'name',
        'unit_type',
        'unit_quantity',
        'unit_price',
        'quantity',
        'line_total',
        'batch_id',
        'cost_price',
        'vat_amount',
    ];

    protected function casts(): array
    {
        return [
            'unit_price' => 'decimal:2',
            'quantity' => 'integer',
            'unit_quantity' => 'decimal:3',
            'line_total' => 'decimal:2',
            'cost_price' => 'decimal:2',
            'vat_amount' => 'decimal:2',
        ];
    }

    public function sale(): BelongsTo
    {
        return $this->belongsTo(Sale::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function batch(): BelongsTo { return $this->belongsTo(Batch::class); }
    public function refundItems(): \Illuminate\Database\Eloquent\Relations\HasMany { return $this->hasMany(RefundItem::class); }
}
