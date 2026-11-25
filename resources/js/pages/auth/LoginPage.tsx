import { useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';

export default function LoginPage() {
  const { shopName } = usePage<{ shopName?: string }>().props;
  const { data, setData, post, processing, errors } = useForm({ identifier: '', password: '' });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    post('/login');
  };

  return <main className="login-page"><form className="login-card" onSubmit={submit}>
    <h1>{shopName || 'Your shop'}</h1><p className="muted">Sign in to start your shift</p>
    <label>Phone or email<input placeholder="0712 345 678" autoComplete="username" value={data.identifier} onChange={event => setData('identifier', event.target.value)} required /></label>
    {errors.identifier && <p className="form-error" role="alert">{errors.identifier}</p>}
    <label>Password or PIN<input placeholder="Password or PIN" type="password" autoComplete="current-password" value={data.password} onChange={event => setData('password', event.target.value)} required /></label>
    {errors.password && <p className="form-error" role="alert">{errors.password}</p>}
    <button className="primary login-submit" disabled={processing}>{processing ? 'Signing in…' : 'Log in'}</button>
    <p className="login-reset">Forgot password? Ask your admin to reset it.</p>
    <a className="login-setup-link" href="/setup">Set up your shop</a>
  </form></main>;
}
