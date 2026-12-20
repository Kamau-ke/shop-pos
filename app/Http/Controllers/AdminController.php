<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Supplier;
use App\Models\Shift;
use App\Models\Product;
use App\Models\Batch;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\category as Category;
use App\Models\shop;
use App\Services\DashboardCache;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminController extends Controller
{
    //

    public function index(Request $request, DashboardCache $dashboardCache, ?string $section = null, ?string $tab = null)
    {
        $actor = $request->user();
        $shop = $actor->shop;
        $sections = [
            'dashboard' => 'Dashboard',
            'products' => 'Products',
            'low-stock' => 'Low stock',
            'almost-expiry' => 'Almost expiry',
            'reports' => 'Reports',
            'operations' => 'Operations',
            'end-of-day' => 'End of day',
            'staff' => 'Staff',
            'settings' => 'Settings',
        ];
        $tabs = [
            'mpesa-payments' => 'M-Pesa payments',
            'discount-approvals' => 'Discount approvals',
            'sale-detail' => 'Sale detail',
            'suppliers' => 'Suppliers',
            'activity-log' => 'Activity log',
            'analytics' => 'Analytics',
            'roles' => 'Roles',
            'setup-wizard' => 'Setup wizard',
            'cashier-shift' => 'Cashier shift',
        ];
        $isAdmin = $actor->isAdmin();
        $permissions = $actor->permissionCodes();
        $can = fn (string $permission): bool => $isAdmin || in_array($permission, $permissions, true);
        $sectionPermissions = [
            'dashboard' => ['dashboard.view'],
            'products' => ['products.view'],
            'low-stock' => ['stock.view'],
            'almost-expiry' => ['stock.view'],
            'reports' => ['reports.view'],
            'end-of-day' => ['reports.view'],
            'staff' => ['staff.manage'],
            'settings' => ['settings.manage'],
        ];
        $tabPermissions = [
            'mpesa-payments' => ['sales.view_all'],
            'discount-approvals' => ['discount.approve', 'discount.request'],
            'sale-detail' => ['sales.void', 'sales.refund'],
            'suppliers' => ['suppliers.manage'],
            'activity-log' => ['activity.view'],
            'analytics' => ['reports.view'],
            'roles' => ['roles.manage'],
            'setup-wizard' => ['settings.manage'],
            'cashier-shift' => ['sales.view_all'],
        ];
        $canAll = fn (array $required): bool => $isAdmin || count(array_intersect($required, $permissions)) === count($required);

        $sectionSlug = $section;
        if ($sectionSlug === null) {
            $sectionSlug = collect(['dashboard', 'products', 'reports', 'operations', 'staff', 'settings'])
                ->first(function (string $candidate) use ($sectionPermissions, $tabPermissions, $can, $canAll): bool {
                    if ($candidate === 'operations') {
                        return collect($tabPermissions)->contains(fn (array $required): bool => $canAll($required));
                    }

                    return $canAll($sectionPermissions[$candidate]);
                });
        }
        abort_unless($sectionSlug !== null && array_key_exists($sectionSlug, $sections), 404);
        abort_if($tab !== null && $sectionSlug !== 'operations', 404);
        $tabSlug = $tab;
        if ($sectionSlug === 'operations') {
            if ($tabSlug === null) {
                $tabSlug = collect($tabPermissions)
                    ->keys()
                    ->first(fn (string $candidate): bool => $canAll($tabPermissions[$candidate]));
            }
            abort_unless($tabSlug !== null && array_key_exists($tabSlug, $tabs), 404);
            abort_unless($canAll($tabPermissions[$tabSlug]), 403);
        } else {
            abort_unless($canAll($sectionPermissions[$sectionSlug] ?? []), 403);
        }

        $staff = $can('staff.manage')
            ? User::query()
                ->where('shop_id', $actor->shop_id)
                ->orderBy('name')
                ->get()
                ->map(fn (User $user) => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                    'contact' => $user->phone ?: $user->email,
                    'role' => $user->role,
                    'active' => (bool) $user->active,
                ])
                ->values()
            : [];
        $suppliers = $can('suppliers.manage')
            ? Supplier::query()
                ->where('shop_id', $actor->shop_id)
                ->withCount('products')
                ->with('creator:id,name')
                ->orderBy('name')
                ->get()
                ->map(fn (Supplier $supplier) => [
                    'id' => $supplier->id,
                    'name' => $supplier->name,
                    'phone' => $supplier->phone,
                    'email' => $supplier->email,
                    'products' => $supplier->products_count,
                    'addedBy' => $supplier->creator?->name ?? '—',
                ])
                ->values()
            : [];
        $shifts = $canAll(['sales.view_all'])
            ? Shift::query()
                ->whereHas('cashier', fn ($query) => $query->where('shop_id', $actor->shop_id))
                ->with('cashier:id,name,role')
                ->latest('opened_at')
                ->limit(100)
                ->get()
            : collect();
        $shiftCashTotals = $shifts->isEmpty() ? collect() : DB::table('payments')
            ->join('sales', 'sales.id', '=', 'payments.sale_id')
            ->whereIn('sales.shift_id', $shifts->pluck('id'))
            ->where('payments.method', 'cash')
            ->select('sales.shift_id', DB::raw('SUM(payments.amount) as cash_paid'))
            ->groupBy('sales.shift_id')
            ->pluck('cash_paid', 'shift_id');
        $shifts = $shifts
                ->map(function (Shift $shift) use ($shiftCashTotals): array {
                    return [
                        'id' => $shift->id,
                        'cashier' => $shift->cashier?->name ?? 'Unknown',
                        'role' => $shift->cashier?->role ?? '',
                        'openedAt' => $shift->opened_at?->toIso8601String(),
                        'openingCash' => (float) $shift->opening_cash,
                        'closedAt' => $shift->closed_at?->toIso8601String(),
                        'countedCash' => $shift->counted_cash === null ? null : (float) $shift->counted_cash,
                        'expectedCash' => $shift->expected_cash === null
                            ? round((float) $shift->opening_cash + (float) ($shiftCashTotals[$shift->id] ?? 0), 2)
                            : (float) $shift->expected_cash,
                        'open' => $shift->closed_at === null,
                    ];
                })
                ->values();
        $productSearch = trim((string) $request->query('search', ''));
        $canViewCosts = $actor->canViewCosts();
        $productsPage = null;
        $products = [];
        $productsPagination = null;
        $canViewProductList = $can('products.view') || ($sectionSlug === 'low-stock' && $can('stock.view'));
        if ($canViewProductList) {
            $productColumns = ['id', 'shop_id', 'category_id', 'supplier_id', 'name', 'unit_type', 'unit_quantity', 'sku', 'barcode', 'selling_price', 'stock', 'reorder_level', 'active', 'vat_category', 'track_expiry'];
            if ($canViewCosts) $productColumns[] = 'buying_price';
            $productQuery = Product::query()
                ->where('shop_id', $actor->shop_id)
                ->select($productColumns)
                ->with(['category:id,name', 'supplier:id,name']);
            if ($sectionSlug === 'low-stock') {
                $productQuery->where('active', true)->whereColumn('stock', '<=', 'reorder_level');
            }
            if ($productSearch !== '') {
                $prefix = addcslashes($productSearch, "%_\\").'%';
                $productQuery->where(fn ($query) => $query
                    ->where('name', 'like', $prefix)
                    ->orWhere('sku', 'like', $prefix)
                    ->orWhere('barcode', 'like', $prefix));
            }
            $productsPage = $productQuery->orderBy('name')->paginate(50)->withQueryString();
            $products = $productsPage->getCollection()->map(fn (Product $product) => [
                    'id' => $product->id,
                    'shopId' => $product->shop_id,
                    'categoryId' => match ($product->category?->name) {
                        'Drinks' => 1,
                        'Bakery' => 2,
                        'Snacks' => 3,
                        'Household' => 4,
                        default => $product->category_id,
                    },
                    'categoryName' => $product->category?->name,
                    'name' => $product->name,
                    'unitType' => $product->unit_type ?? 'piece',
                    'unitQuantity' => (float) ($product->unit_quantity ?? 1),
                    'sku' => $product->sku,
                    'barcode' => $product->barcode,
                    'sellingPrice' => (float) $product->selling_price,
                    'stock' => (int) $product->stock,
                    'reorderLevel' => (int) $product->reorder_level,
                    'active' => (bool) $product->active,
                    'supplier' => $product->supplier?->name,
                    'vatCategory' => $product->vat_category?->value === 'zero' ? 'zero-rated' : ($product->vat_category?->value ?? 'standard'),
                    'trackExpiry' => (bool) $product->track_expiry,
                    ...($canViewCosts
                        ? ['buyingPrice' => (float) $product->buying_price]
                        : []),
                ])->values();
            $productsPagination = [
                'currentPage' => $productsPage->currentPage(),
                'lastPage' => $productsPage->lastPage(),
                'total' => $productsPage->total(),
                'search' => $productSearch,
            ];
        }
        $expiryLots = [];
        $expiryPagination = null;
        $expiryOrder = 'shortest';
        if ($sectionSlug === 'almost-expiry' && $can('stock.view')) {
            $expiryOrder = $request->validate(['expiry_order' => ['sometimes', 'in:shortest,longest']])['expiry_order'] ?? 'shortest';
            $expiryPage = Batch::query()
                ->where('quantity_remaining', '>', 0)
                ->whereBetween('expiry_date', [today(), today()->addDays(30)])
                ->whereHas('product', fn ($query) => $query->where('shop_id', $actor->shop_id)->where('active', true))
                ->with('product:id,shop_id,name,sku')
                ->orderBy('expiry_date', $expiryOrder === 'shortest' ? 'asc' : 'desc')
                ->orderBy('id')
                ->paginate(50)
                ->withQueryString();
            $expiryLots = $expiryPage->getCollection()->map(fn (Batch $batch) => [
                'id' => $batch->id,
                'productName' => $batch->product?->name ?? 'Unknown product',
                'sku' => $batch->product?->sku,
                'expiryDate' => $batch->expiry_date?->toDateString(),
                'quantityRemaining' => (int) $batch->quantity_remaining,
                'daysRemaining' => (int) today()->diffInDays($batch->expiry_date),
            ])->values();
            $expiryPagination = [
                'currentPage' => $expiryPage->currentPage(),
                'lastPage' => $expiryPage->lastPage(),
                'total' => $expiryPage->total(),
            ];
        }
        $mpesaSales = [];
        if ($sectionSlug === 'operations' && $can('sales.view_all')) {
            $mpesaSales = Sale::query()
                ->where('shop_id', $actor->shop_id)
                ->where('status', 'completed')
                ->whereHas('payments', fn ($query) => $query->where('method', 'mpesa'))
                ->with([
                    'items:id,sale_id,name,quantity',
                    'payments:id,sale_id,method,amount',
                ])
                ->latest('created_at')
                ->limit(100)
                ->get(['id', 'receipt_no', 'created_at'])
                ->map(fn (Sale $sale) => [
                    'id' => $sale->id,
                    'receiptNo' => $sale->receipt_no,
                    'createdAt' => $sale->created_at?->toIso8601String(),
                    'items' => $sale->items->map(fn (SaleItem $item) => [
                        'name' => $item->name,
                        'quantity' => (int) $item->quantity,
                    ])->values(),
                    'mpesaAmount' => (float) $sale->payments
                        ->where('method', 'mpesa')
                        ->sum(fn ($payment) => (float) $payment->amount),
                ])
                ->values();
        }
        $categories = $can('products.view')
            ? Category::query()->where('shop_id', $actor->shop_id)->orderBy('name')->get(['id', 'name'])
            : [];
        $reportsData = null;
        if ($sectionSlug === 'reports' && $can('reports.view')) {
            $filters = $request->validate([
                'period' => ['sometimes', 'in:Today,7 days,30 days,Custom'],
                'group' => ['sometimes', 'in:day,product,cashier'],
                'start' => ['nullable', 'date'],
                'end' => ['nullable', 'date'],
            ]);
            $period = (string) ($filters['period'] ?? '7 days');
            $group = (string) ($filters['group'] ?? 'day');
            $today = now()->endOfDay();
            $start = match ($period) {
                'Today' => now()->startOfDay(),
                '30 days' => now()->subDays(29)->startOfDay(),
                'Custom' => ! empty($filters['start']) ? \Illuminate\Support\Carbon::parse($filters['start'])->startOfDay() : now()->subDays(6)->startOfDay(),
                default => now()->subDays(6)->startOfDay(),
            };
            $end = $period === 'Custom' && ! empty($filters['end'])
                ? \Illuminate\Support\Carbon::parse($filters['end'])->endOfDay()
                : $today;
            if ($start->gt($end)) [$start, $end] = [$end->copy()->startOfDay(), $start->copy()->endOfDay()];

            $reportSummary = Sale::query()
                ->where('shop_id', $actor->shop_id)
                ->where('status', 'completed')
                ->whereBetween('created_at', [$start, $end])
                ->selectRaw('COALESCE(SUM(total), 0) as sales, COUNT(*) as transactions')
                ->first();
            $summarySales = (float) ($reportSummary?->sales ?? 0);
            $summaryTransactions = (int) ($reportSummary?->transactions ?? 0);

            if ($group === 'product') {
                $reportQuery = SaleItem::query()->join('sales', 'sales.id', '=', 'sale_items.sale_id')
                    ->where('sales.shop_id', $actor->shop_id)->where('sales.status', 'completed')->whereBetween('sales.created_at', [$start, $end])
                    ->selectRaw('sale_items.name as label, SUM(sale_items.line_total) as sales, SUM(sale_items.quantity) as transactions')
                    ->groupBy('sale_items.name')->orderByDesc('sales');
            } elseif ($group === 'cashier') {
                $reportQuery = Sale::query()->join('users', 'users.id', '=', 'sales.cashier_id')
                    ->where('sales.shop_id', $actor->shop_id)->where('sales.status', 'completed')->whereBetween('sales.created_at', [$start, $end])
                    ->selectRaw('users.name as label, SUM(sales.total) as sales, COUNT(sales.id) as transactions')
                    ->groupBy('users.id', 'users.name')->orderByDesc('sales');
            } else {
                $reportQuery = Sale::query()->where('shop_id', $actor->shop_id)->where('status', 'completed')->whereBetween('created_at', [$start, $end])
                    ->selectRaw('DATE(created_at) as label, SUM(total) as sales, COUNT(id) as transactions')
                    ->groupByRaw('DATE(created_at)')->orderBy('label');
            }
            $reportPage = $reportQuery->paginate(50)->withQueryString();
            $reportsData = [
                'rows' => $reportPage->getCollection()->map(fn ($row) => ['name' => (string) $row->label, 'sales' => (float) $row->sales, 'transactions' => (int) $row->transactions])->values(),
                'summary' => [
                    'sales' => $summarySales,
                    'transactions' => $summaryTransactions,
                    'averageSale' => $summaryTransactions > 0 ? round($summarySales / $summaryTransactions, 2) : 0,
                ],
                'period' => $period, 'group' => $group, 'start' => $start->toDateString(), 'end' => $end->toDateString(),
                'currentPage' => $reportPage->currentPage(), 'lastPage' => $reportPage->lastPage(), 'total' => $reportPage->total(),
            ];
        }

        $dashboardData = $sectionSlug === 'dashboard' && $can('dashboard.view') ? $dashboardCache->forShop((int) $actor->shop_id) : null;
        if ($dashboardData !== null && ! $can('reports.view')) unset($dashboardData['profit']);

        return inertia('admin/AdminPage', [
            'dashboardData' => $dashboardData,
            'staff' => $staff,
            'suppliers' => $suppliers,
            'supplierOptions' => collect($suppliers)->map(fn (array $supplier) => ['name' => $supplier['name']])->values(),
            'shifts' => $shifts,
            'initialProducts' => $products,
            'productsPagination' => $productsPagination,
            'mpesaSales' => $mpesaSales,
            'expiryLots' => $expiryLots,
            'expiryPagination' => $expiryPagination,
            'expiryOrder' => $expiryOrder,
            'productCategories' => $categories,
            'reportsData' => $reportsData,
            'initialSettings' => $shop ? [
                'shopName' => $shop->name,
                'address' => $shop->address ?? '',
                'phone' => $shop->phone ?? '',
                'header' => $shop->receipt_header ?? '',
                'footer' => $shop->receipt_footer ?? '',
                'paper' => $shop->paper_width ?? '80mm',
                'blockOutOfStock' => (bool) $shop->block_out_of_stock,
                'allowDiscount' => (bool) $shop->allow_discount,
                'currency' => $shop->currency ?? 'KES',
                'vatRegistered' => (bool) $shop->vat_registered,
                'vatRate' => (float) $shop->vat_rate,
                'pricesIncludeVat' => (bool) $shop->prices_include_vat,
                'maxDiscount' => (float) $shop->max_discount,
            ] : null,
            'initialSection' => $sections[$sectionSlug],
            'initialOperationsTab' => $sectionSlug === 'operations' ? $tabs[$tabSlug] : 'M-Pesa payments',
        ]);
    }

    public function exportReport(Request $request): StreamedResponse
    {
        $filters = $request->validate([
            'period' => ['sometimes', 'in:Today,7 days,30 days,Custom'],
            'group' => ['sometimes', 'in:day,product,cashier'],
            'start' => ['nullable', 'date'],
            'end' => ['nullable', 'date'],
        ]);
        $period = (string) ($filters['period'] ?? '7 days');
        $group = (string) ($filters['group'] ?? 'day');
        $start = match ($period) {
            'Today' => now()->startOfDay(),
            '30 days' => now()->subDays(29)->startOfDay(),
            'Custom' => ! empty($filters['start']) ? \Illuminate\Support\Carbon::parse($filters['start'])->startOfDay() : now()->subDays(6)->startOfDay(),
            default => now()->subDays(6)->startOfDay(),
        };
        $end = $period === 'Custom' && ! empty($filters['end'])
            ? \Illuminate\Support\Carbon::parse($filters['end'])->endOfDay()
            : now()->endOfDay();
        if ($start->gt($end)) [$start, $end] = [$end->copy()->startOfDay(), $start->copy()->endOfDay()];
        $shopId = (int) $request->user()->shop_id;

        if ($group === 'product') {
            $rows = SaleItem::query()->join('sales', 'sales.id', '=', 'sale_items.sale_id')
                ->where('sales.shop_id', $shopId)->where('sales.status', 'completed')->whereBetween('sales.created_at', [$start, $end])
                ->selectRaw('sale_items.name as label, SUM(sale_items.line_total) as sales, SUM(sale_items.quantity) as transactions')
                ->groupBy('sale_items.name')->orderByDesc('sales')->cursor();
        } elseif ($group === 'cashier') {
            $rows = Sale::query()->join('users', 'users.id', '=', 'sales.cashier_id')
                ->where('sales.shop_id', $shopId)->where('sales.status', 'completed')->whereBetween('sales.created_at', [$start, $end])
                ->selectRaw('users.name as label, SUM(sales.total) as sales, COUNT(sales.id) as transactions')
                ->groupBy('users.id', 'users.name')->orderByDesc('sales')->cursor();
        } else {
            $rows = Sale::query()->where('shop_id', $shopId)->where('status', 'completed')->whereBetween('created_at', [$start, $end])
                ->selectRaw('DATE(created_at) as label, SUM(total) as sales, COUNT(id) as transactions')
                ->groupByRaw('DATE(created_at)')->orderBy('label')->cursor();
        }

        return response()->streamDownload(function () use ($rows, $group): void {
            $stream = fopen('php://output', 'w');
            fputcsv($stream, [$group === 'product' ? 'Product' : ($group === 'day' ? 'Day' : 'Cashier'), 'Sales', $group === 'product' ? 'Items' : 'Transactions']);
            foreach ($rows as $row) fputcsv($stream, [$row->label, $row->sales, $row->transactions]);
            fclose($stream);
        }, 'soko-sales-report.csv', ['Content-Type' => 'text/csv']);
    }

    public function updateSettings(Request $request)
    {
        $data = $request->validate([
            'shopName' => ['required', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'header' => ['nullable', 'string', 'max:255'],
            'footer' => ['nullable', 'string', 'max:255'],
            'paper' => ['required', 'in:58mm,80mm'],
            'blockOutOfStock' => ['required', 'boolean'],
            'allowDiscount' => ['required', 'boolean'],
            'currency' => ['required', 'string', 'size:3'],
            'vatRegistered' => ['sometimes', 'boolean'],
            'vatRate' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'pricesIncludeVat' => ['sometimes', 'boolean'],
            'maxDiscount' => ['sometimes', 'numeric', 'min:0', 'max:100'],
        ]);

        $shop = $request->user()->shop;
        abort_unless($shop instanceof shop, 404);
        $shop->update([
            'name' => $data['shopName'],
            'address' => $data['address'] ?? null,
            'phone' => $data['phone'] ?? null,
            'receipt_header' => $data['header'] ?? null,
            'receipt_footer' => $data['footer'] ?? null,
            'paper_width' => $data['paper'],
            'block_out_of_stock' => $data['blockOutOfStock'],
            'allow_discount' => $data['allowDiscount'],
            'currency' => strtoupper($data['currency']),
            'vat_registered' => $data['vatRegistered'] ?? false,
            'vat_rate' => $data['vatRate'] ?? 16,
            'prices_include_vat' => $data['pricesIncludeVat'] ?? true,
            'max_discount' => $data['maxDiscount'] ?? 0,
        ]);

        return back()->with('success', 'Shop settings saved.');
    }

    
    
}
