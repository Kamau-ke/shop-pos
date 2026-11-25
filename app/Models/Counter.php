<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Counter extends Model
{
    protected $fillable = ['name', 'value'];
    protected function casts(): array { return ['value' => 'integer']; }
}
