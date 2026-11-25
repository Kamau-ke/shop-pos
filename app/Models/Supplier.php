<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Supplier extends Model
{
    protected $fillable = ['shop_id', 'name', 'phone', 'email', 'kra_pin', 'created_by'];

    public function creator(): BelongsTo { return $this->belongsTo(User::class, 'created_by'); }
    public function products(): HasMany { return $this->hasMany(Product::class); }
    public function batches(): HasMany { return $this->hasMany(Batch::class); }
}
