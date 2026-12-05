<?php

namespace App\Console\Commands;

use App\Services\StockCacheAudit;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class CheckStockCache extends Command
{
    protected $signature = 'products:check-stock-cache';
    protected $description = 'Report product stock cache mismatches against stock movements';

    public function handle(StockCacheAudit $audit): int
    {
        $count = $audit->check(function (int $id, int $cached, int $ledger): void {
            $message = "Product {$id}: cache {$cached}, movement ledger {$ledger}";
            $this->warn($message);
            Log::warning('Product stock cache mismatch', ['product_id' => $id, 'cached_stock' => $cached, 'ledger_stock' => $ledger]);
        });
        $this->info("Checked product stock cache; {$count} mismatch(es) found.");

        return $count > 0 ? self::FAILURE : self::SUCCESS;
    }
}
