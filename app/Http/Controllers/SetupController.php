<?php

namespace App\Http\Controllers;

use App\Models\Owner;
use App\Models\User;
use App\Models\shop;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SetupController extends Controller
{
    public function show()
    {
        return inertia('SetupPage', ['available' => !User::query()->exists()]);
    }

    public function store(Request $request)
    {
        if (User::query()->exists()) {
            throw ValidationException::withMessages([
                'shop_name' => 'Setup has already been completed.',
            ]);
        }

        $data = $request->validate([
            'shop_name' => ['required', 'string', 'max:255'],
            'name' => ['required', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:32', 'unique:users,phone'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'terms' => ['accepted'],
        ]);

        $user = DB::transaction(function () use ($data) {
            $shop = shop::create([
                'name' => $data['shop_name'],
                'address' => $data['address'] ?? null,
                'phone' => $data['phone'],
                'receipt_footer' => 'Thank you, come again',
                'currency' => 'KES',
            ]);

            $user = User::create([
                'shop_id' => $shop->id,
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'],
                'role' => 'owner',
                'active' => true,
                'password' => $data['password'],
            ]);

            Owner::create(['shop_id' => $shop->id, 'user_id' => $user->id]);

            return $user;
        });

        Auth::login($user);
        $request->session()->regenerate();

        return redirect()->route('home');
    }
}
