<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;
use App\Support\PinUniqueness;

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
            'role' => ['required', 'string', 'max:50', function (string $attribute, mixed $value, \Closure $fail): void {
                $name = mb_strtolower(trim((string) $value));
                $known = \App\Models\Role::query()->whereRaw('LOWER(name) = ?', [$name])->where('name', '!=', 'Admin')->exists()
                    || in_array($name, ['cashier', 'supervisor', 'manager'], true);
                if (! $known) $fail('Choose one of the roles set up for this shop.');
            }],
            'password' => ['required', 'string', 'min:6', 'max:255'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) return;

            $credential = (string) $this->input('password');
            if ($this->filled('email') && mb_strlen($credential) < 8) {
                $validator->errors()->add('password', 'Use at least 8 characters for a password when the account has an email.');
            } elseif (! $this->filled('email') && ! preg_match('/^\d{6,8}$/', $credential)) {
                $validator->errors()->add('password', 'Phone-only accounts need a PIN with 6 to 8 digits.');
            } elseif (! $this->filled('email') && ! PinUniqueness::isAvailable($credential)) {
                $validator->errors()->add('password', 'This PIN is already assigned to another user. Choose a unique PIN.');
            }
        }];
    }
}
