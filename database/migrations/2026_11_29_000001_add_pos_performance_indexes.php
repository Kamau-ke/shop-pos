<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->index(['shop_id', 'active', 'name'], 'products_shop_active_name_idx');
        });

        Schema::table('stock_movements', function (Blueprint $table) {
            $table->index(['product_id', 'batch_id'], 'stock_movements_product_batch_idx');
        });

        Schema::table('sales', function (Blueprint $table) {
            $table->index(['created_at', 'cashier_id'], 'sales_created_cashier_idx');
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->index(['sale_id', 'method'], 'payments_sale_method_idx');
        });

        Schema::table('sale_items', function (Blueprint $table) {
            $table->index(['sale_id', 'product_id'], 'sale_items_sale_product_idx');
        });
    }

    public function down(): void
    {
        Schema::table('sale_items', fn (Blueprint $table) => $table->dropIndex('sale_items_sale_product_idx'));
        Schema::table('payments', fn (Blueprint $table) => $table->dropIndex('payments_sale_method_idx'));
        Schema::table('sales', fn (Blueprint $table) => $table->dropIndex('sales_created_cashier_idx'));
        Schema::table('stock_movements', fn (Blueprint $table) => $table->dropIndex('stock_movements_product_batch_idx'));
        Schema::table('products', fn (Blueprint $table) => $table->dropIndex('products_shop_active_name_idx'));
    }
};
