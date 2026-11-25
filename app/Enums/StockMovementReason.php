<?php

namespace App\Enums;

enum StockMovementReason: string
{
    case Sale = 'sale';
    case Restock = 'restock';
    case Adjustment = 'adjustment';
    case Expired = 'expired';
    case Void = 'void';
    case Refund = 'refund';
}
