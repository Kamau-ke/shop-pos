<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('roles', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->boolean('is_system')->default(false);
            $table->timestamps();
        });

        Schema::create('permissions', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('group');
            $table->timestamps();
        });

        Schema::create('role_permission', function (Blueprint $table) {
            $table->foreignId('role_id')->constrained()->cascadeOnDelete();
            $table->foreignId('permission_id')->constrained()->cascadeOnDelete();
            $table->primary(['role_id', 'permission_id']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('role_id')->nullable()->after('role')->constrained()->nullOnDelete();
            $table->string('pin')->nullable();
            $table->boolean('must_change_password')->default(false);
            $table->string('theme')->default('light');
        });

        Schema::create('suppliers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('shop_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('phone', 32)->nullable();
            $table->string('email')->nullable();
            $table->string('kra_pin')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['shop_id', 'name']);
        });

        Schema::table('products', function (Blueprint $table) {
            $table->foreignId('supplier_id')->nullable()->after('category_id')->constrained()->nullOnDelete();
            $table->string('vat_category', 16)->default('standard');
            $table->boolean('track_expiry')->default(false);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
        });

        Schema::create('batches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->foreignId('supplier_id')->nullable()->constrained()->nullOnDelete();
            $table->string('batch_no')->nullable();
            $table->date('expiry_date')->nullable();
            $table->unsignedInteger('quantity_received');
            $table->unsignedInteger('quantity_remaining');
            $table->decimal('buying_price', 10, 2)->default(0);
            $table->timestamp('received_at')->nullable();
            $table->timestamps();
            $table->index(['product_id', 'expiry_date']);
        });

        $timestamp = now();
        DB::table('products')->where('stock', '>', 0)->orderBy('id')->chunkById(500, function ($products) use ($timestamp): void {
            foreach ($products as $product) {
                $batchId = DB::table('batches')->insertGetId([
                    'product_id' => $product->id,
                    'supplier_id' => null,
                    'batch_no' => 'OPENING-'.$product->id,
                    'expiry_date' => null,
                    'quantity_received' => $product->stock,
                    'quantity_remaining' => $product->stock,
                    'buying_price' => $product->buying_price,
                    'received_at' => $timestamp,
                    'created_at' => $timestamp,
                    'updated_at' => $timestamp,
                ]);

            }
        });

        Schema::table('sales', function (Blueprint $table) {
            $table->foreignId('shift_id')->nullable()->index();
            $table->foreignId('discount_approval_id')->nullable()->index();
            $table->decimal('vat_total', 12, 2)->default(0);
            $table->string('idempotency_key', 100)->nullable()->unique();
            $table->string('status', 32)->default('completed')->change();
        });

        Schema::create('discount_approvals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('requested_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->decimal('amount', 12, 2);
            $table->text('reason');
            $table->string('status', 16)->default('pending');
            $table->timestamps();
        });

        Schema::table('sales', function (Blueprint $table) {
            $table->foreign('discount_approval_id')->references('id')->on('discount_approvals')->nullOnDelete();
        });

        Schema::create('shifts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cashier_id')->constrained('users')->restrictOnDelete();
            $table->timestamp('opened_at');
            $table->decimal('opening_cash', 12, 2)->default(0);
            $table->timestamp('closed_at')->nullable();
            $table->decimal('counted_cash', 12, 2)->nullable();
            $table->decimal('expected_cash', 12, 2)->nullable();
            $table->timestamps();
            $table->index(['cashier_id', 'closed_at']);
        });

        Schema::table('sales', function (Blueprint $table) {
            $table->foreign('shift_id')->references('id')->on('shifts')->nullOnDelete();
        });

        Schema::table('sale_items', function (Blueprint $table) {
            $table->foreignId('batch_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('cost_price', 12, 2)->default(0);
            $table->decimal('vat_amount', 12, 2)->default(0);
        });

        Schema::table('stock_movements', function (Blueprint $table) {
            $table->foreignId('batch_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('sale_id')->nullable()->constrained()->nullOnDelete();
            $table->string('reason', 20)->change();
        });

        DB::table('batches')->where('batch_no', 'like', 'OPENING-%')->orderBy('id')->chunkById(500, function ($batches) use ($timestamp): void {
            foreach ($batches as $batch) {
                DB::table('stock_movements')->insert([
                    'product_id' => $batch->product_id,
                    'batch_id' => $batch->id,
                    'quantity_change' => $batch->quantity_received,
                    'reason' => 'restock',
                    'note' => 'Opening stock balance carried forward during batch migration',
                    'created_by' => null,
                    'created_at' => $timestamp,
                    'updated_at' => $timestamp,
                ]);
            }
        });

        Schema::create('refunds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_id')->constrained()->restrictOnDelete();
            $table->string('type', 16);
            $table->text('reason');
            $table->string('method', 20)->nullable();
            $table->decimal('total', 12, 2);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('refund_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('refund_id')->constrained()->cascadeOnDelete();
            $table->foreignId('sale_item_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('quantity');
            $table->boolean('restock')->default(false);
            $table->timestamps();
        });

        Schema::table('stock_movements', function (Blueprint $table) {
            $table->foreignId('refund_id')->nullable()->constrained()->nullOnDelete();
        });

        Schema::create('payment_methods', function (Blueprint $table) {
            $table->id();
            $table->string('code', 20)->unique();
            $table->string('label');
            $table->boolean('enabled')->default(true);
            $table->timestamps();
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->string('customer_name')->nullable();
        });

        Schema::create('counters', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->unsignedBigInteger('value')->default(0);
            $table->timestamps();
        });

        Schema::table('shops', function (Blueprint $table) {
            $table->boolean('vat_registered')->default(false);
            $table->decimal('vat_rate', 5, 2)->default(16);
            $table->boolean('prices_include_vat')->default(true);
            $table->decimal('max_discount', 5, 2)->default(0);
        });

        Schema::create('notifications', function (Blueprint $table) {
            $table->id();
            $table->string('type', 20);
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('batch_id')->nullable()->constrained()->nullOnDelete();
            $table->text('message');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
            $table->index(['type', 'read_at']);
        });

        Schema::create('activity_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('role_name')->nullable();
            $table->string('action');
            $table->nullableMorphs('subject');
            $table->json('before')->nullable();
            $table->json('after')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activity_logs');
        Schema::dropIfExists('notifications');
        Schema::table('shops', fn (Blueprint $table) => $table->dropColumn(['vat_registered', 'vat_rate', 'prices_include_vat', 'max_discount']));
        Schema::dropIfExists('counters');
        Schema::table('payments', fn (Blueprint $table) => $table->dropColumn('customer_name'));
        Schema::dropIfExists('payment_methods');
        Schema::table('stock_movements', function (Blueprint $table) {
            $table->dropConstrainedForeignId('refund_id');
        });
        Schema::dropIfExists('refund_items');
        Schema::dropIfExists('refunds');
        Schema::table('stock_movements', function (Blueprint $table) {
            $table->dropConstrainedForeignId('sale_id');
            $table->dropConstrainedForeignId('batch_id');
        });
        Schema::table('sale_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('batch_id');
            $table->dropColumn(['cost_price', 'vat_amount']);
        });
        Schema::table('sales', fn (Blueprint $table) => $table->dropConstrainedForeignId('discount_approval_id'));
        Schema::dropIfExists('discount_approvals');
        Schema::table('sales', function (Blueprint $table) {
            $table->dropConstrainedForeignId('shift_id');
            $table->dropUnique(['idempotency_key']);
            $table->dropColumn(['vat_total', 'idempotency_key']);
        });
        Schema::dropIfExists('shifts');
        Schema::dropIfExists('batches');
        Schema::table('products', function (Blueprint $table) {
            $table->dropConstrainedForeignId('supplier_id');
            $table->dropConstrainedForeignId('created_by');
            $table->dropColumn(['vat_category', 'track_expiry']);
        });
        Schema::dropIfExists('suppliers');
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('role_id');
            $table->dropColumn(['pin', 'must_change_password', 'theme']);
        });
        Schema::dropIfExists('role_permission');
        Schema::dropIfExists('permissions');
        Schema::dropIfExists('roles');
    }
};
