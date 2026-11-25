<?php

namespace App\Models;

use App\Enums\DiscountApprovalStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class DiscountApproval extends Model
{
    protected $fillable = ['requested_by', 'approved_by', 'amount', 'reason', 'status'];
    protected function casts(): array { return ['amount' => 'decimal:2', 'status' => DiscountApprovalStatus::class]; }
    public function requester(): BelongsTo { return $this->belongsTo(User::class, 'requested_by'); }
    public function approver(): BelongsTo { return $this->belongsTo(User::class, 'approved_by'); }
    public function sale(): HasOne { return $this->hasOne(Sale::class); }
}
