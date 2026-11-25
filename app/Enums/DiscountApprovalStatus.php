<?php

namespace App\Enums;

enum DiscountApprovalStatus: string
{
    case Pending = 'pending';
    case Approved = 'approved';
    case Rejected = 'rejected';
    case Used = 'used';
}
