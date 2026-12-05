<?php

namespace Tests\Feature;

use App\Enums\StockMovementReason;
use App\Models\Batch;
use App\Models\Permission;
use App\Models\Product;
use App\Models\Role;
use App\Models\Shift;
use App\Models\StockMovement;
use App\Models\User;
use App\Models\shop;
use App\Services\SaleService;
use App\Services\StockCacheAudit;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PosPerformancePreservationTest extends TestCase
{
    use RefreshDatabase;

    public function test_sale_totals_and_fefo_batch_deductions_remain_unchanged(): void
    {
        [$shop, $cashier] = $this->shopAndUser('cashier');
        $product = Product::query()->create([
            'shop_id' => $shop->id, 'name' => 'Milk', 'sku' => 'MILK-1', 'buying_price' => 5,
            'selling_price' => 10, 'stock' => 5, 'reorder_level' => 1, 'active' => true,
            'vat_category' => 'standard', 'track_expiry' => true,
        ]);
        $earlier = Batch::query()->create([
            'product_id' => $product->id, 'batch_no' => 'EARLY', 'expiry_date' => today()->addDays(2),
            'quantity_received' => 2, 'quantity_remaining' => 2, 'buying_price' => 4, 'received_at' => now(),
        ]);
        $later = Batch::query()->create([
            'product_id' => $product->id, 'batch_no' => 'LATE', 'expiry_date' => today()->addDays(20),
            'quantity_received' => 3, 'quantity_remaining' => 3, 'buying_price' => 5, 'received_at' => now(),
        ]);
        foreach ([[$earlier, 2], [$later, 3]] as [$batch, $quantity]) {
            StockMovement::query()->create([
                'product_id' => $product->id, 'batch_id' => $batch->id, 'quantity_change' => $quantity,
                'reason' => StockMovementReason::Restock->value, 'note' => 'Opening test stock', 'created_by' => $cashier->id,
            ]);
        }
        Shift::query()->create(['cashier_id' => $cashier->id, 'opened_at' => now(), 'opening_cash' => 0]);

        $sale = app(SaleService::class)->create($cashier, [['product_id' => $product->id, 'quantity' => 4]], ['method' => 'cash', 'amount' => 40]);

        $this->assertSame(40.0, (float) $sale->subtotal);
        $this->assertSame(40.0, (float) $sale->total);
        $this->assertSame(2, (int) $sale->items()->where('batch_id', $earlier->id)->sum('quantity'));
        $this->assertSame(2, (int) $sale->items()->where('batch_id', $later->id)->sum('quantity'));
        $this->assertSame(1, (int) $product->fresh()->stock);
        $this->assertSame(1, (int) StockMovement::query()->where('product_id', $product->id)->sum('quantity_change'));
    }

    public function test_product_permission_still_returns_forbidden_without_grant(): void
    {
        [, $user] = $this->shopAndUser('cashier');

        $this->actingAs($user)->get('/products')->assertForbidden();
    }

    public function test_cashier_product_page_does_not_expose_buying_price(): void
    {
        [$shop, $cashier] = $this->shopAndUser('cashier', ['products.view']);
        Product::query()->create([
            'shop_id' => $shop->id, 'name' => 'Milk', 'sku' => 'MILK-1', 'buying_price' => 5,
            'selling_price' => 10, 'stock' => 4, 'reorder_level' => 1, 'active' => true,
            'vat_category' => 'standard', 'track_expiry' => false,
        ]);

        $this->actingAs($cashier)->get('/admin/products')->assertInertia(fn (Assert $page) => $page
            ->component('admin/AdminPage')
            ->has('initialProducts.0')
            ->missing('initialProducts.0.buyingPrice'));
    }

    public function test_stock_cache_matches_the_stock_movement_ledger(): void
    {
        [$shop, $cashier] = $this->shopAndUser('manager');
        $product = Product::query()->create([
            'shop_id' => $shop->id, 'name' => 'Bread', 'sku' => 'BREAD-1', 'buying_price' => 2,
            'selling_price' => 5, 'stock' => 7, 'reorder_level' => 1, 'active' => true,
            'vat_category' => 'standard', 'track_expiry' => false,
        ]);
        StockMovement::query()->create([
            'product_id' => $product->id, 'quantity_change' => 7,
            'reason' => StockMovementReason::Restock->value, 'note' => 'Opening stock', 'created_by' => $cashier->id,
        ]);
        $mismatches = [];

        $count = app(StockCacheAudit::class)->check(function (int $id, int $cached, int $ledger) use (&$mismatches): void {
            $mismatches[] = compact('id', 'cached', 'ledger');
        });

        $this->assertSame(0, $count);
        $this->assertSame([], $mismatches);
    }

    /** @param array<int, string> $permissionCodes @return array{shop, User} */
    private function shopAndUser(string $roleName, array $permissionCodes = []): array
    {
        $shop = shop::query()->create(['name' => 'Test Shop']);
        $role = Role::query()->create(['name' => ucfirst($roleName)]);
        foreach ($permissionCodes as $code) {
            $permission = Permission::query()->firstOrCreate(['code' => $code], ['group' => 'Tests']);
            $role->permissions()->attach($permission);
        }
        $user = User::factory()->create([
            'shop_id' => $shop->id, 'role' => $roleName, 'role_id' => $role->id, 'active' => true,
        ]);

        return [$shop, $user];
    }
}
