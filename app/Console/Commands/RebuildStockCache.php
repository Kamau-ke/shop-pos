<?php

namespace App\Console\Commands;

use App\Services\StockCacheAudit;
use Illuminate\Console\Command;

class RebuildStockCache extends Command
{
    protected $signature = 'products:rebuild-stock-cache';
    protected $description = 'Rebuild products.stock from the stock movement ledger';

    public function handle(StockCacheAudit $audit): int
    {
        $result = $audit->rebuild(fn (int $id, int $stock) => $this->error("Product {$id} has negative ledger stock ({$stock}); left unchanged."));
        $this->info("Rebuilt {$result['corrected']} product stock cache value(s).");
        if ($result['negative'] > 0) $this->error("Found {$result['negative']} negative ledger balance(s); resolve these before rebuilding them.");

        return $result['negative'] > 0 ? self::FAILURE : self::SUCCESS;
    }
}
