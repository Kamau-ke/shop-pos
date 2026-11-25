<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Shift extends Model
{
    protected $fillable = ['cashier_id', 'opened_at', 'opening_cash', 'closed_at', 'counted_cash', 'expected_cash'];
    protected function casts(): array { return ['opened_at' => 'datetime', 'closed_at' => 'datetime', 'opening_cash' => 'decimal:2', 'counted_cash' => 'decimal:2', 'expected_cash' => 'decimal:2']; }
    public function cashier(): BelongsTo { return $this->belongsTo(User::class, 'cashier_id'); }
    public function sales(): HasMany { return $this->hasMany(Sale::class); }
}
