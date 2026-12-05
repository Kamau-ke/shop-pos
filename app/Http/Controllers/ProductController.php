<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProductRequest;
use App\Models\Product;
use App\Services\ProductService;
use App\Services\ProductImportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse|\Inertia\Response
    {
        $query = Product::query()
            ->where('shop_id', $request->user()->shop_id)
            ->select(['id', 'shop_id', 'category_id', 'supplier_id', 'name', 'unit_type', 'unit_quantity', 'sku', 'barcode', 'selling_price', 'stock', 'reorder_level', 'active'])
            ->with(['category:id,name', 'supplier:id,name']);
        $search = trim((string) $request->query('search', ''));
        if ($search !== '') {
            $prefix = addcslashes($search, "%_\\").'%';
            $query->where(fn ($products) => $products
                ->where('name', 'like', $prefix)
                ->orWhere('sku', 'like', $prefix)
                ->orWhere('barcode', 'like', $prefix));
        }
        $products = $query->orderBy('name')->paginate(50)->withQueryString();

        return $request->expectsJson()
            ? response()->json(['products' => $products])
            : inertia('admin/ProductCatalogPage', ['products' => $products]);
    }

    public function changes(Request $request): JsonResponse
    {
        $data = $request->validate(['since' => ['required', 'date']]);
        $asOf = now();
        $products = Product::query()
            ->where('shop_id', $request->user()->shop_id)
            ->where('updated_at', '>=', Carbon::parse($data['since'])->subSecond())
            ->where('updated_at', '<=', $asOf)
            ->orderBy('updated_at')
            ->orderBy('id')
            ->get(['id', 'name', 'barcode', 'selling_price', 'stock', 'active'])
            ->map(fn (Product $product) => [
                'id' => $product->id,
                'name' => $product->name,
                'barcode' => $product->barcode,
                'selling_price' => (float) $product->selling_price,
                'stock' => (int) $product->stock,
                'active' => (bool) $product->active,
            ])
            ->values();

        return response()->json(['products' => $products, 'serverTime' => $asOf->toIso8601String()]);
    }

    public function import(Request $request, ProductImportService $importer): RedirectResponse|JsonResponse
    {
        $data = $request->validate([
            'products' => ['required', 'array', 'min:1', 'max:20000'],
            'products.*.name' => ['required', 'string', 'max:255'],
            'products.*.selling_price' => ['required', 'numeric', 'min:0'],
            'products.*.stock' => ['nullable', 'integer', 'min:0'],
            'products.*.barcode' => ['nullable', 'string', 'max:100'],
        ]);
        $count = $importer->import($request->user(), $data['products']);

        return $request->expectsJson()
            ? response()->json(['imported' => $count], 201)
            : back()->with('importedProductCount', $count);
    }

    public function store(ProductRequest $request, ProductService $products): RedirectResponse|JsonResponse
    {
        $product = $products->create($request->user(), $request->validated());

        $posProduct = $this->toPosProduct($product, $request->user()->role !== 'cashier' && $request->user()->roleRecord?->name !== 'Cashier');

        return $request->expectsJson()
            ? response()->json(['product' => $posProduct], 201)
            : back()->with('createdProduct', $posProduct);
    }

    public function update(ProductRequest $request, Product $product, ProductService $products): RedirectResponse|JsonResponse
    {
        abort_unless($product->shop_id === $request->user()->shop_id, 404);
        $product = $products->update($product, $request->user(), $request->validated());

        return $request->expectsJson()
            ? response()->json(['product' => $this->toPosProduct($product, $request->user()->role !== 'cashier' && $request->user()->roleRecord?->name !== 'Cashier')])
            : back()->with('updatedProduct', $this->toPosProduct($product, $request->user()->role !== 'cashier' && $request->user()->roleRecord?->name !== 'Cashier'));
    }

    public function deactivate(Request $request, Product $product, ProductService $products): RedirectResponse|JsonResponse
    {
        abort_unless($product->shop_id === $request->user()->shop_id, 404);
        $product = $products->deactivate($product, $request->user());

        return $request->expectsJson() ? response()->json(['product' => $product]) : back()->with('deactivatedProductId', $product->id);
    }

    private function toPosProduct(Product $product, bool $canViewCosts): array
    {
        $data = [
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
        ];
        if ($canViewCosts) $data['buyingPrice'] = (float) $product->buying_price;

        return $data;
    }
}
