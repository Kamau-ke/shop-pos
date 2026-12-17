<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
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
        $request->merge(['login_mode' => $request->input('login_mode', 'password')]);
        $passwordRules = ['required', 'string'];
        if ($request->input('login_mode') === 'pin') {
            $passwordRules[] = 'regex:/^\d{6,8}$/';
        }
        $credentials = $request->validate([
            'login_mode' => ['nullable', 'in:password,pin'],
            'identifier' => ['required_if:login_mode,password', 'nullable', 'string'],
            'password' => $passwordRules,
        ]);
        $loginMode = $credentials['login_mode'] ?? 'password';

        // Staff can sign in with a short numeric PIN, so guessing must be expensive: 5 tries per identifier+IP, then a lockout.
        $throttleIdentity = $loginMode === 'pin' ? 'pin-only' : Str::lower($credentials['identifier']);
        $throttleKey = $throttleIdentity.'|'.$request->ip();
        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            $minutes = (int) ceil(RateLimiter::availableIn($throttleKey) / 60);
            $errorField = $loginMode === 'pin' ? 'password' : 'identifier';
            throw ValidationException::withMessages([
                $errorField => "Too many sign-in attempts. Try again in {$minutes} minute(s).",
            ]);
        }

        if ($loginMode === 'pin') {
            $matches = User::query()->where('active', true)->whereNotNull('pin')->get()
                ->filter(fn (User $candidate) => Hash::check($credentials['password'], $candidate->pin));
            $user = $matches->count() === 1 ? $matches->first() : null;
            $authenticated = $user !== null;
        } else {
            $field = filter_var($credentials['identifier'], FILTER_VALIDATE_EMAIL) ? 'email' : 'phone';
            $user = User::query()
                ->where($field, $credentials['identifier'])
                ->where('active', true)
                ->first();
            $authenticated = $user && Hash::check($credentials['password'], $user->password);
        }

        if (! $authenticated) {
            RateLimiter::hit($throttleKey, 600);
            throw ValidationException::withMessages([
                'password' => $loginMode === 'pin' ? 'The PIN is invalid.' : 'The phone or email and password do not match.',
            ]);
        }

        RateLimiter::clear($throttleKey);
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
