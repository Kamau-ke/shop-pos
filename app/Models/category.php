<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class category extends Model
{
    protected $fillable = ['shop_id', 'name'];

    public function shop(): BelongsTo
    {
        return $this->belongsTo(shop::class);
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }
}
