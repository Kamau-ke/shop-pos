<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Batch extends Model
{
    protected $fillable = ['product_id', 'supplier_id', 'batch_no', 'expiry_date', 'quantity_received', 'quantity_remaining', 'buying_price', 'received_at'];

    protected function casts(): array
    {
        return ['expiry_date' => 'date', 'received_at' => 'datetime', 'quantity_received' => 'integer', 'quantity_remaining' => 'integer', 'buying_price' => 'decimal:2'];
    }

    public function scopeSellable(Builder $query): Builder
    {
        return $query->where('quantity_remaining', '>', 0)
            ->where(fn (Builder $q) => $q->whereNull('expiry_date')->orWhereDate('expiry_date', '>=', today()));
    }

    public function product(): BelongsTo { return $this->belongsTo(Product::class); }
    public function supplier(): BelongsTo { return $this->belongsTo(Supplier::class); }
    public function stockMovements(): HasMany { return $this->hasMany(StockMovement::class); }
}
