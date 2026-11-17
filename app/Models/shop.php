<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class shop extends Model
{
    protected $fillable = [
        'name',
        'address',
        'phone',
        'receipt_header',
        'receipt_footer',
        'currency',
        'paper_width',
        'block_out_of_stock',
        'allow_discount',
    ];

    protected function casts(): array
    {
        return [
            'block_out_of_stock' => 'boolean',
            'allow_discount' => 'boolean',
        ];
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function categories(): HasMany
    {
        return $this->hasMany(category::class);
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    public function sales(): HasMany
    {
        return $this->hasMany(Sale::class);
    }

    public function ownerships(): HasMany
    {
        return $this->hasMany(Owner::class);
    }

    public function owners(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'owners')->withTimestamps();
    }
}
