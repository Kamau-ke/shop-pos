<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreStaffRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->active;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['nullable', 'required_without:phone', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'required_without:email', 'string', 'max:32', 'unique:users,phone'],
            'role' => ['required', 'in:cashier,supervisor,manager'],
            'password' => ['required', 'string', 'min:4', 'max:255'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) return;

            $credential = (string) $this->input('password');
            if ($this->filled('email') && mb_strlen($credential) < 8) {
                $validator->errors()->add('password', 'Use at least 8 characters for a password when the account has an email.');
            } elseif (! $this->filled('email') && ! preg_match('/^\d{4,8}$/', $credential)) {
                $validator->errors()->add('password', 'Phone-only accounts need a PIN with 4 to 8 digits.');
            }
        }];
    }
}
