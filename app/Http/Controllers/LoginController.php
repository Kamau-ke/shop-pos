<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class LoginController extends Controller
{
    //

    public function showLoginForm()
    {
        return inertia('auth/LoginPage');
    }

    public function login(Request $request)
    {
        $credentials = $request->validate([
            'identifier' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        $field = filter_var($credentials['identifier'], FILTER_VALIDATE_EMAIL)
            ? 'email'
            : 'phone';
        $user = User::query()
            ->where($field, $credentials['identifier'])
            ->where('active', true)
            ->first();

        $passwordMatches = $user && Hash::check($credentials['password'], $user->password);
        $pinMatches = $user && $user->pin && Hash::check($credentials['password'], $user->pin);
        if (!$user || (! $passwordMatches && ! $pinMatches)) {
            throw ValidationException::withMessages([
                'identifier' => 'The phone or email and password do not match.',
            ]);
        }

        Auth::login($user);
        $request->session()->regenerate();

        return redirect()->intended('/');
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login');
    }
}
