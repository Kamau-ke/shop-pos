import { useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';

type SetupPageProps = { available?: boolean };
type SetupData = { shop_name: string; name: string; address: string; phone: string; email: string; password: string; password_confirmation: string; terms: boolean };

export default function SetupPage() {
  const { available = true } = usePage<SetupPageProps>().props;
  const { data, setData, post, processing, errors } = useForm<SetupData>({ shop_name: '', name: '', address: '', phone: '', email: '', password: '', password_confirmation: '', terms: false });
  const submit = (event: FormEvent) => { event.preventDefault(); post('/setup'); };
  if (!available) return <main className="login-page setup-page auth-page"><section className="login-card setup-card"><span className="auth-eyebrow">ACCOUNT SETUP</span><h1>Setup is complete</h1><p className="muted">An admin account already exists for this installation.</p><a className="primary login-submit setup-link" href="/login">Go to log in</a></section></main>;
  return <main className="login-page setup-page auth-page">
    <form className="login-card setup-card" onSubmit={submit}>
    <span className="auth-eyebrow">FIRST-TIME SETUP</span><h1>Set up your shop</h1><p className="muted">Create your shop and admin account.</p>
    <label>Shop name<input value={data.shop_name} onChange={event => setData('shop_name', event.target.value)} required /></label>{errors.shop_name && <p className="form-error" role="alert">{errors.shop_name}</p>}
    <label>Your name<input value={data.name} onChange={event => setData('name', event.target.value)} required /></label>{errors.name && <p className="form-error" role="alert">{errors.name}</p>}
    <label>Phone number<input type="tel" value={data.phone} onChange={event => setData('phone', event.target.value)} required /></label>{errors.phone && <p className="form-error" role="alert">{errors.phone}</p>}
    <label>Email<input type="email" autoComplete="email" value={data.email} onChange={event => setData('email', event.target.value)} required /></label>{errors.email && <p className="form-error" role="alert">{errors.email}</p>}
    <label>Password<input type="password" autoComplete="new-password" value={data.password} onChange={event => setData('password', event.target.value)} required /></label>{errors.password && <p className="form-error" role="alert">{errors.password}</p>}
    <label>Confirm password<input type="password" autoComplete="new-password" value={data.password_confirmation} onChange={event => setData('password_confirmation', event.target.value)} required /></label>
    <label className="setup-agreement"><input type="checkbox" checked={data.terms} onChange={event => setData('terms', event.target.checked)} /> I agree to the terms of use</label>{errors.terms && <p className="form-error" role="alert">{errors.terms}</p>}
    <button className="primary login-submit" disabled={processing}>{processing ? 'Creating account…' : 'Create admin account'}</button>
    <p className="setup-once-note">The first admin account can be created only once. Add staff and set permissions after setup.</p>
  </form></main>;
}
