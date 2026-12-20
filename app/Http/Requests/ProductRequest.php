<?php

namespace App\Http\Requests;

use App\Models\Product;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ProductRequest extends FormRequest
{
    public function authorize(): bool { return (bool) $this->user()?->active; }

    public function rules(): array
    {
        $shopId = $this->user()->shop_id;
        $productId = $this->route('product') instanceof Product ? $this->route('product')->id : null;
        $canViewCosts = $this->user()->canViewCosts();

        return [
            'name' => ['required', 'string', 'max:255'],
            'unit_type' => ['sometimes', 'in:piece,kg,g,litre,ml'],
            'unit_quantity' => ['sometimes', 'numeric', 'gt:0', 'max:1000000'],
            'category_id' => ['nullable', 'integer', Rule::exists('categories', 'id')->where('shop_id', $shopId)],
            'category_name' => ['nullable', 'string', 'max:255'],
            'supplier_id' => ['nullable', 'integer', Rule::exists('suppliers', 'id')->where('shop_id', $shopId)],
            'supplier_name' => ['nullable', 'string', 'max:255'],
            'sku' => ['nullable', 'string', 'max:80', Rule::unique('products', 'sku')->where('shop_id', $shopId)->ignore($productId)],
            'barcode' => ['nullable', 'string', 'max:100', Rule::unique('products', 'barcode')->where('shop_id', $shopId)->ignore($productId)],
            'buying_price' => [$canViewCosts ? 'required' : 'sometimes', 'numeric', 'min:0'],
            'selling_price' => ['required', 'numeric', 'min:0'],
            'stock' => ['nullable', 'integer', 'min:0'],
            'expiry_date' => $productId === null
                ? [Rule::requiredIf(fn () => $this->boolean('track_expiry')), 'nullable', 'date', 'after_or_equal:today']
                : ['nullable', 'date'],
            'reorder_level' => ['nullable', 'integer', 'min:0'],
            'vat_category' => ['required', 'in:standard,zero,zero-rated,exempt'],
            'track_expiry' => ['sometimes', 'boolean'],
            'active' => ['sometimes', 'boolean'],
        ];
    }
}
