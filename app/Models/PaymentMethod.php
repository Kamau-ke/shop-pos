<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PaymentMethod extends Model
{
    protected $fillable = ['code', 'label', 'enabled'];
    protected function casts(): array { return ['enabled' => 'boolean']; }
    public function payments(): HasMany { return $this->hasMany(Payment::class, 'method', 'code'); }
}
