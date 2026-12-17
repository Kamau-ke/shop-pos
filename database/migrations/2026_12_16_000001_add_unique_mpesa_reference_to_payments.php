<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // An M-Pesa transaction code can pay for exactly one sale. NULL references (cash, credit) are not constrained.
        Schema::table('payments', function (Blueprint $table) {
            $table->unique(['method', 'reference'], 'payments_method_reference_unique');
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropUnique('payments_method_reference_unique');
        });
    }
};
