<?php

namespace App\Models;

use App\Enums\VatCategory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;


class Product extends Model
{
    //

        protected $fillable = [
        'shop_id',
        'category_id',
        'supplier_id',
        'name',
        'unit_type',
        'unit_quantity',
        'sku',
        'barcode',
        'buying_price',
        'selling_price',
        'stock',
        'reorder_level',
        'active',
        'vat_category',
        'track_expiry',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'buying_price' => 'decimal:2',
            'selling_price' => 'decimal:2',
            'stock' => 'integer',
            'unit_quantity' => 'decimal:3',
            'reorder_level' => 'integer',
            'active' => 'boolean',
            'track_expiry' => 'boolean',
            'vat_category' => VatCategory::class,
        ];
    }

    public function shop()
    {
        return $this->belongsTo(shop::class);
    }

    public function category()
    {
        return $this->belongsTo(category::class);
    }

    public function supplier(): BelongsTo { return $this->belongsTo(Supplier::class); }
    public function batches(): HasMany { return $this->hasMany(Batch::class); }
    public function scopeActive(Builder $query): Builder { return $query->where('active', true); }
    public function scopeWithStock(Builder $query): Builder
    {
        return $query->withSum(['batches as stock' => fn (Builder $b) => $b->sellable()], 'quantity_remaining');
    }

    public function stockMovements()
    {
        return $this->hasMany(StockMovement::class);
    }

    public function saleItems()
    {
        return $this->hasMany(SaleItem::class);
    }
}



