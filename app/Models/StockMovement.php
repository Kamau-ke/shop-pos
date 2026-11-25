<?php

namespace App\Models;

use App\Enums\StockMovementReason as MovementReason;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StockMovement extends Model
{
    protected $fillable = [
        'product_id',
        'quantity_change',
        'reason',
        'note',
        'created_by',
        'batch_id',
        'sale_id',
        'refund_id',
    ];

    protected function casts(): array
    {
        return ['quantity_change' => 'integer', 'reason' => MovementReason::class];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function batch(): BelongsTo { return $this->belongsTo(Batch::class); }
    public function sale(): BelongsTo { return $this->belongsTo(Sale::class); }
    public function refund(): BelongsTo { return $this->belongsTo(Refund::class); }
}
