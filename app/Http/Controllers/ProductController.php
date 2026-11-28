<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProductRequest;
use App\Models\Product;
use App\Services\ProductService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse|\Inertia\Response
    {
        $products = Product::query()->where('shop_id', $request->user()->shop_id)->with(['category', 'supplier'])->withStock()->orderBy('name')->paginate(50);

        return $request->expectsJson()
            ? response()->json(['products' => $products])
            : inertia('admin/ProductCatalogPage', ['products' => $products]);
    }

    public function store(ProductRequest $request, ProductService $products): RedirectResponse|JsonResponse
    {
        $product = $products->create($request->user(), $request->validated());

        $posProduct = $this->toPosProduct($product);

        return $request->expectsJson()
            ? response()->json(['product' => $posProduct], 201)
            : back()->with('createdProduct', $posProduct);
    }

    public function update(ProductRequest $request, Product $product, ProductService $products): RedirectResponse|JsonResponse
    {
        abort_unless($product->shop_id === $request->user()->shop_id, 404);
        $product = $products->update($product, $request->user(), $request->validated());

        return $request->expectsJson()
            ? response()->json(['product' => $this->toPosProduct($product)])
            : back()->with('updatedProduct', $this->toPosProduct($product));
    }

    public function deactivate(Request $request, Product $product, ProductService $products): RedirectResponse|JsonResponse
    {
        abort_unless($product->shop_id === $request->user()->shop_id, 404);
        $product = $products->deactivate($product, $request->user());

        return $request->expectsJson() ? response()->json(['product' => $product]) : back()->with('deactivatedProductId', $product->id);
    }

    private function toPosProduct(Product $product): array
    {
        return [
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
            'buyingPrice' => (float) $product->buying_price,
            'sellingPrice' => (float) $product->selling_price,
            'stock' => (int) $product->stock,
            'reorderLevel' => (int) $product->reorder_level,
            'active' => (bool) $product->active,
            'supplier' => $product->supplier?->name,
            'vatCategory' => $product->vat_category?->value === 'zero' ? 'zero-rated' : ($product->vat_category?->value ?? 'standard'),
            'trackExpiry' => (bool) $product->track_expiry,
        ];
    }
}
