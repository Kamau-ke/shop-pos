<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Model\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Model\Relation\HasMany; 


class Product extends Model
{
    //

        protected $fillable = [
        'shop_id',
        'category_id',
        'name',
        'sku',
        'barcode',
        'buying_price',
        'selling_price',
        'stock',
        'reorder_level',
        'active',
    ];

    protected function casts(): array
    {
        return [
            'buying_price' => 'decimal:2',
            'selling_price' => 'decimal:2',
            'stock' => 'integer',
            'reorder_level' => 'integer',
            'active' => 'boolean',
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

    public function stockMovements()
    {
        return $this->hasMany(StockMovement::class);
    }

    public function saleItems()
    {
        return $this->hasMany(SaleItem::class);
    }
}



