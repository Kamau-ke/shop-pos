import { useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';

export default function LoginPage() {
  const { shopName } = usePage<{ shopName?: string }>().props;
  const { data, setData, post, processing, errors } = useForm({ identifier: '', password: '', login_mode: 'password' });
  const [loginMode, setLoginMode] = useState<'password' | 'pin'>('password');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    post('/login');
  };

  const changeLoginMode = (mode: 'password' | 'pin') => {
    setLoginMode(mode);
    setData('login_mode', mode);
    setData('password', '');
  };
  const enterPinDigit = (digit: string) => {
    setData('password', `${data.password}${digit}`.replace(/\D/g, '').slice(0, 8));
  };

  return <main className="login-page auth-page">
    <form className="login-card" onSubmit={submit}>
    <span className="auth-eyebrow">WELCOME BACK</span><h1>Log in</h1><p className="muted">Sign in to {shopName || 'your shop'} to start your shift.</p>
    <div className="login-mode-tabs" role="group" aria-label="Choose sign-in method">
      <button type="button" className={loginMode === 'password' ? 'active' : ''} aria-pressed={loginMode === 'password'} onClick={() => changeLoginMode('password')}>Password</button>
      <button type="button" className={loginMode === 'pin' ? 'active' : ''} aria-pressed={loginMode === 'pin'} onClick={() => changeLoginMode('pin')}>PIN only</button>
    </div>
    {loginMode === 'password' && <><label>Phone or email<input type="text" inputMode="text" placeholder="0712 345 678" autoComplete="username" value={data.identifier} onChange={event => setData('identifier', event.target.value)} required /></label>{errors.identifier && <p className="form-error" role="alert">{errors.identifier}</p>}</>}
    <label>{loginMode === 'pin' ? 'PIN' : 'Password'}<input placeholder={loginMode === 'pin' ? 'Enter your PIN' : 'Enter your password'} type="password" inputMode={loginMode === 'pin' ? 'numeric' : undefined} autoComplete={loginMode === 'pin' ? 'off' : 'current-password'} minLength={loginMode === 'pin' ? 6 : undefined} maxLength={loginMode === 'pin' ? 8 : undefined} value={data.password} onChange={event => setData('password', loginMode === 'pin' ? event.target.value.replace(/\D/g, '').slice(0, 8) : event.target.value)} required /></label>
    {loginMode === 'pin' && <div className="login-keypad" aria-label="PIN keypad">
      {'123456789'.split('').map(digit => <button type="button" key={digit} onClick={() => enterPinDigit(digit)} disabled={processing}>{digit}</button>)}
      <button type="button" className="keypad-action" onClick={() => setData('password', '')} disabled={processing}>Clear</button>
      <button type="button" onClick={() => enterPinDigit('0')} disabled={processing}>0</button>
      <button type="button" className="keypad-action" onClick={() => setData('password', data.password.slice(0, -1))} disabled={processing} aria-label="Delete last character">⌫</button>
    </div>}
    {errors.password && <p className="form-error" role="alert">{errors.password}</p>}
    <button className="primary login-submit" disabled={processing}>{processing ? 'Signing in…' : 'Log in'}</button>
    <p className="login-reset">Forgot password? Ask your admin to reset it.</p>
    <a className="login-setup-link" href="/setup">Set up your shop</a>
  </form></main>;
}
