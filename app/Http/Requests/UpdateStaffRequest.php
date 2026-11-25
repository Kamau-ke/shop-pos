<?php

namespace App\Http\Requests;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateStaffRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->active;
    }

    public function rules(): array
    {
        $staff = $this->route('user');
        $staffId = $staff instanceof User ? $staff->id : $staff;

        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['nullable', 'required_without:phone', 'email', 'max:255', Rule::unique('users', 'email')->ignore($staffId)],
            'phone' => ['nullable', 'required_without:email', 'string', 'max:32', Rule::unique('users', 'phone')->ignore($staffId)],
            'role' => ['required', 'in:cashier,supervisor,manager'],
        ];
    }
}
