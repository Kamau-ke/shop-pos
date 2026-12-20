import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, KeyRound, UserRound } from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import CashierLayout from '../../components/CashierLayout';

type Profile = { name: string; email: string | null; phone: string | null; role: string; shop: string | null; canSell: boolean; canOpenAdmin: boolean; shiftOpen: boolean; shiftDetails: string };
const localDateKey = () => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export default function ProfilePage({ profile }: { profile: Profile }) {
    const { data, setData, put, processing, errors, reset } = useForm({ current_password: '', password: '', password_confirmation: '' });
    const [success, setSuccess] = useState('');
    const { auth } = usePage<{ auth?: { user?: { id?: number } } }>().props;
    const heldCount = (() => {
        try {
            const saved = localStorage.getItem(`pos-held-sales-${auth?.user?.id ?? 'local'}`);
            if (!saved) return 0;
            const data = JSON.parse(saved) as { date?: string; sales?: unknown[] };
            return data.date === localDateKey() ? (data.sales?.length ?? 0) : 0;
        } catch { return 0; }
    })();
    const submit = (event: FormEvent) => {
        event.preventDefault();
        setSuccess('');
        put('/profile/password', {
            preserveScroll: true,
            onSuccess: page => {
                const flash = page.props.flash as { success?: string } | undefined;
                setSuccess(flash?.success || 'Password changed successfully.');
                reset();
            },
        });
    };

    const content = <main className="profile-page" style={{ minHeight: 0, background: 'transparent' }}>
        <header className="profile-page-header">
            <div><span className="profile-eyebrow">ACCOUNT</span><h1>My profile</h1><p>View your account details and change your password.</p></div>
            <div className="profile-page-nav">
                {profile.canSell && <Link href="/sale" className="admin-outline"><ArrowLeft size={16} />Back to sale</Link>}
                {profile.canOpenAdmin && <Link href="/admin/dashboard" className="admin-outline">Admin workspace</Link>}
            </div>
        </header>

        <div className="profile-content-grid">
            <section className="admin-card profile-details-card">
                <div className="profile-card-heading"><span><UserRound size={20} /></span><div><h2>Personal details</h2><p>Your account information</p></div></div>
                <dl className="profile-details-list">
                    <div><dt>Name</dt><dd>{profile.name}</dd></div>
                    <div><dt>Role</dt><dd>{profile.role}</dd></div>
                    <div><dt>Email</dt><dd>{profile.email || 'Not provided'}</dd></div>
                    <div><dt>Phone</dt><dd>{profile.phone || 'Not provided'}</dd></div>
                    <div><dt>Shop</dt><dd>{profile.shop || 'Not assigned'}</dd></div>
                </dl>
            </section>

            <section className="admin-card profile-password-card">
                <div className="profile-card-heading"><span><KeyRound size={20} /></span><div><h2>Change password</h2><p>Confirm your current password or PIN first.</p></div></div>
                <form className="profile-password-form" onSubmit={submit}>
                    <label>Current password or PIN<input className="admin-input" type="password" autoComplete="current-password" value={data.current_password} onChange={event => setData('current_password', event.target.value)} required /></label>
                    {errors.current_password && <p className="form-error">{errors.current_password}</p>}
                    <label>New password<input className="admin-input" type="password" autoComplete="new-password" minLength={1} maxLength={4} value={data.password} onChange={event => setData('password', event.target.value)} required /><small>Use up to 4 characters.</small></label>
                    {errors.password && <p className="form-error">{errors.password}</p>}
                    <label>Confirm new password<input className="admin-input" type="password" autoComplete="new-password" value={data.password_confirmation} onChange={event => setData('password_confirmation', event.target.value)} required /></label>
                    {errors.password_confirmation && <p className="form-error">{errors.password_confirmation}</p>}
                    {success && <p className="profile-success" role="status">{success}</p>}
                    <button className="admin-primary" type="submit" disabled={processing}>{processing ? 'Saving…' : 'Update password'}</button>
                </form>
            </section>
        </div>
    </main>;

    if (profile.canOpenAdmin) return <AdminLayout section="Dashboard" profileActive shopName={profile.shop || 'Your shop'} toast="" onNavigate={section => {
        const paths: Record<string, string> = { Dashboard: '/admin/dashboard', Products: '/admin/products', 'Low stock': '/admin/low-stock', 'Almost expiry': '/admin/almost-expiry', Reports: '/admin/reports', Operations: '/admin/operations', Staff: '/admin/staff', Settings: '/admin/settings', 'End of day': '/admin/end-of-day' };
        router.get(paths[section] || '/admin');
    }} onBack={() => router.get('/sale')} onSalesHistory={() => router.get('/admin/operations', { tab: 'sales' })} onLogout={() => router.post('/logout')}>{content}</AdminLayout>;

    return <CashierLayout activeView="profile" className="cashier-subpage-content" heldCount={heldCount} shiftOpen={profile.shiftOpen} shiftDetails={profile.shiftDetails} onSale={() => router.get('/sale')} onAvailableProducts={() => router.get('/sale', { view: 'available' })} onLowStock={() => router.get('/sale', { view: 'low-stock' })} onSalesHistory={() => router.get('/sale', { view: 'history' })} onHeldSales={() => router.get('/sale', { view: 'held' })} onAdmin={() => router.get('/sale')} onShiftAction={() => router.get('/sale')} onLogout={() => router.post('/logout')}>{content}</CashierLayout>;
}
