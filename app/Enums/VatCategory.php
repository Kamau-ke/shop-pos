<?php

namespace App\Enums;

enum VatCategory: string
{
    case Standard = 'standard';
    case Zero = 'zero';
    case Exempt = 'exempt';
}
