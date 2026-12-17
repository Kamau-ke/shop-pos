<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreSaleRequest extends FormRequest
{
    public function authorize(): bool { return (bool) $this->user()?->active; }

    public function rules(): array
    {
        return [
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'payment' => ['required', 'array'],
            'payment.method' => ['required', 'in:cash,mpesa,credit'],
            'payment.amount' => ['required', 'numeric', 'min:0'],
            'payment.reference' => ['nullable', 'string', 'max:100'],
            'payment.customer_name' => ['nullable', 'required_if:payment.method,credit', 'string', 'max:255'],
            'idempotency_key' => ['nullable', 'string', 'max:100'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'discount_approval_id' => ['nullable', 'integer', 'exists:discount_approvals,id'],
        ];
    }
}
