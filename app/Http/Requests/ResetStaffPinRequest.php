<?php

namespace App\Http\Requests;

use App\Models\User;
use App\Support\PinUniqueness;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class ResetStaffPinRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->active;
    }

    public function rules(): array
    {
        return [
            'pin' => ['required', 'regex:/^\d{6,8}$/'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $user = $this->route('user');
            $userId = $user instanceof User ? $user->id : (int) $user;

            if (! PinUniqueness::isAvailable((string) $this->input('pin'), $userId)) {
                $validator->errors()->add('pin', 'This PIN is already assigned to another user. Choose a unique PIN.');
            }
        }];
    }
}
