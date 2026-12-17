import { useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';

export default function LoginPage() {
  const { shopName } = usePage<{ shopName?: string }>().props;
  const { data, setData, post, processing, errors } = useForm({ identifier: '', password: '', login_mode: 'password' });
  const [loginMode, setLoginMode] = useState<'password' | 'pin'>('password');
  const [shiftPasswordKeys, setShiftPasswordKeys] = useState(false);
  const [activeField, setActiveField] = useState<'identifier' | 'password'>('identifier');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    post('/login');
  };

  const changeLoginMode = (mode: 'password' | 'pin') => {
    setLoginMode(mode);
    setActiveField(mode === 'pin' ? 'password' : 'identifier');
    setData('login_mode', mode);
    setData('password', '');
  };
  const activeValue = loginMode === 'pin' || activeField === 'password' ? data.password : data.identifier;
  const updateActiveValue = (value: string) => {
    if (loginMode === 'pin' || activeField === 'password') {
      setData('password', loginMode === 'pin' ? value.replace(/\D/g, '').slice(0, 8) : value);
    } else {
      setData('identifier', value);
    }
  };
  const enterKey = (key: string) => {
    updateActiveValue(`${activeValue}${key}`);
    if (shiftPasswordKeys && /^[a-z]$/i.test(key)) setShiftPasswordKeys(false);
  };

  return <main className="login-page auth-page">
    <form className="login-card" onSubmit={submit}>
    <span className="auth-eyebrow">WELCOME BACK</span><h1>Log in</h1><p className="muted">Sign in to {shopName || 'your shop'} to start your shift.</p>
    <div className="login-mode-tabs" role="group" aria-label="Choose sign-in method">
      <button type="button" className={loginMode === 'password' ? 'active' : ''} aria-pressed={loginMode === 'password'} onClick={() => changeLoginMode('password')}>Password</button>
      <button type="button" className={loginMode === 'pin' ? 'active' : ''} aria-pressed={loginMode === 'pin'} onClick={() => changeLoginMode('pin')}>PIN only</button>
    </div>
    {loginMode === 'password' && <><label>Phone or email<input type="text" inputMode="text" placeholder="0712 345 678" autoComplete="username" value={data.identifier} onFocus={() => setActiveField('identifier')} onChange={event => setData('identifier', event.target.value)} required /></label>{errors.identifier && <p className="form-error" role="alert">{errors.identifier}</p>}</>}
    <label>{loginMode === 'pin' ? 'PIN' : 'Password'}<input placeholder={loginMode === 'pin' ? 'Enter your PIN' : 'Enter your password'} type="password" inputMode={loginMode === 'pin' ? 'numeric' : undefined} autoComplete={loginMode === 'pin' ? 'off' : 'current-password'} minLength={loginMode === 'pin' ? 6 : undefined} maxLength={loginMode === 'pin' ? 8 : undefined} value={data.password} onFocus={() => setActiveField('password')} onChange={event => setData('password', loginMode === 'pin' ? event.target.value.replace(/\D/g, '').slice(0, 8) : event.target.value)} required /></label>
    <div className="login-password-keyboard" aria-label="On-screen keyboard">
      <span className="login-keyboard-target">Keyboard input: {loginMode === 'pin' ? 'PIN' : activeField === 'identifier' ? 'Phone or email' : 'Password'}</span>
      {loginMode === 'pin' ? <div className="login-keypad">
        {'123456789'.split('').map(digit => <button type="button" key={digit} onClick={() => enterKey(digit)} disabled={processing}>{digit}</button>)}
        <button type="button" className="keypad-action" onClick={() => updateActiveValue('')} disabled={processing}>Clear</button>
        <button type="button" onClick={() => enterKey('0')} disabled={processing}>0</button>
        <button type="button" className="keypad-action" onClick={() => updateActiveValue(activeValue.slice(0, -1))} disabled={processing} aria-label="Delete last character">⌫</button>
      </div> : <>
        {['1234567890', 'qwertyuiop', 'asdfghjkl'].map((row, rowIndex) => <div className="login-password-key-row" key={rowIndex}>{row.split('').map(key => <button type="button" key={key} onClick={() => enterKey(key)} disabled={processing}>{key}</button>)}</div>)}
        <div className="login-password-key-row">{'@._-+!?'.split('').map(key => <button type="button" key={key} onClick={() => enterKey(key)} disabled={processing}>{key}</button>)}</div>
        <div className="login-password-key-row"><button type="button" className="password-key-action" onClick={() => setShiftPasswordKeys(!shiftPasswordKeys)} disabled={processing} aria-label="Toggle uppercase">⇧</button>{'zxcvbnm'.split('').map(key => <button type="button" key={key} onClick={() => enterKey(shiftPasswordKeys ? key.toUpperCase() : key)} disabled={processing}>{shiftPasswordKeys ? key.toUpperCase() : key}</button>)}<button type="button" className="password-key-action" onClick={() => updateActiveValue(activeValue.slice(0, -1))} disabled={processing} aria-label="Delete last character">⌫</button></div>
        <div className="login-password-key-row"><button type="button" className="password-key-action" onClick={() => updateActiveValue('')} disabled={processing}>Clear</button><button type="button" className="password-space-key" onClick={() => enterKey(' ')} disabled={processing}>Space</button></div>
      </>}
    </div>
    {errors.password && <p className="form-error" role="alert">{errors.password}</p>}
    <button className="primary login-submit" disabled={processing}>{processing ? 'Signing in…' : 'Log in'}</button>
    <p className="login-reset">Forgot password? Ask your admin to reset it.</p>
    <a className="login-setup-link" href="/setup">Set up your shop</a>
  </form></main>;
}
