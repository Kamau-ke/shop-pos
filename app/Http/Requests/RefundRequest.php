<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class RefundRequest extends FormRequest
{
    public function authorize(): bool { return (bool) $this->user()?->active; }

    public function rules(): array
    {
        return [
            'reason' => ['required', 'string', 'max:2000'],
            'method' => ['nullable', 'in:cash,mpesa,credit'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.sale_item_id' => ['required', 'integer', 'exists:sale_items,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.restock' => ['sometimes', 'boolean'],
        ];
    }
}
