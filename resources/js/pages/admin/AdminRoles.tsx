import { useState } from 'react';
import type { FormEvent } from 'react';
import { router, usePage } from '@inertiajs/react';
import AdminTitle from '../../components/admin/AdminTitle';

type RoleRow = { id: number; name: string; builtIn: boolean; isAdmin: boolean; users: number; permissions: string[] };
type RolesAdmin = { roles: RoleRow[]; permissions: { code: string; group: string }[] } | null;

const LABELS: Record<string, string> = {
    'dashboard.view': 'View dashboard', 'sale.sell': 'Open the sale screen and sell', 'sale.hold': 'Hold sales',
    'sales.view_own': 'See own sales', 'sales.view_all': 'See all sales', 'sales.void': 'Void a sale', 'sales.refund': 'Refund a sale',
    'discount.request': 'Request a discount', 'discount.approve': 'Approve discounts', 'products.view': 'View products',
    'products.create': 'Add products', 'products.edit': 'Edit and deactivate products', 'suppliers.manage': 'Manage suppliers',
    'stock.view': 'View stock levels', 'stock.receive': 'Receive stock', 'stock.adjust': 'Adjust stock and write off expired',
    'reports.view': 'View and export reports', 'activity.view': 'View the activity log', 'staff.manage': 'Add, edit and deactivate staff',
    'passwords.reset': 'Reset staff passwords and PINs', 'roles.manage': 'Create and edit roles', 'settings.manage': 'Change shop settings',
};
const GROUPS: Record<string, string> = { dashboard: 'Dashboard', sales: 'Sales', discounts: 'Discounts', products: 'Products', suppliers: 'Suppliers', stock: 'Stock', reports: 'Reports', audit: 'Audit', staff: 'Staff and roles', settings: 'Settings' };

export default function AdminRoles({ notify }: { notify: (message: string) => void }) {
    const data = usePage<{ rolesAdmin: RolesAdmin }>().props.rolesAdmin;
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [newRole, setNewRole] = useState('');
    if (!data) return <><AdminTitle title="Roles and permissions" /><p className="admin-muted">You do not have access to manage roles.</p></>;
    const current = data.roles.find(role => role.id === selectedId) ?? data.roles.find(role => !role.isAdmin) ?? data.roles[0];
    const onError = (errors: Record<string, string>) => notify(Object.values(errors)[0] ?? 'Something went wrong');
    const create = (event: FormEvent) => {
        event.preventDefault();
        const name = newRole.trim();
        if (name.length < 2) return;
        router.post('/admin/roles', { name, permissions: [] }, { preserveScroll: true, onSuccess: () => { setNewRole(''); notify('Role created. Tick what it may do, then save.'); }, onError });
    };

    return <>
        <AdminTitle title="Roles and permissions" />
        <div className="admin-products-layout ops-roles-layout">
            <section className="admin-card">
                <h2>Roles</h2>
                {data.roles.map(role => <button className={`ops-role-row ${current?.id === role.id ? 'active' : ''}`} key={role.id} onClick={() => setSelectedId(role.id)}><strong>{role.name}</strong><span>{role.isAdmin ? 'Built in · full access' : `${role.users} ${role.users === 1 ? 'person' : 'people'}`}</span></button>)}
                <form className="ops-create-role" onSubmit={create}><input className="admin-input" value={newRole} onChange={event => setNewRole(event.target.value)} placeholder="New role name" maxLength={50} /><button className="admin-primary">Create role</button></form>
            </section>
            {current && <RoleEditor key={`${current.id}:${current.permissions.join(',')}`} role={current} permissions={data.permissions} notify={notify} onError={onError} />}
        </div>
    </>;
}

function RoleEditor({ role, permissions, notify, onError }: { role: RoleRow; permissions: { code: string; group: string }[]; notify: (message: string) => void; onError: (errors: Record<string, string>) => void }) {
    const [draft, setDraft] = useState<string[]>(role.permissions);
    const dirty = draft.slice().sort().join() !== role.permissions.slice().sort().join();
    const toggle = (code: string) => setDraft(current => current.includes(code) ? current.filter(item => item !== code) : [...current, code]);
    const groups = [...new Set(permissions.map(permission => permission.group))];
    return <section className="admin-card">
        <div className="ops-role-heading"><h2>{role.name}: pages and actions</h2>{!role.builtIn && !role.isAdmin && <button className="admin-danger" onClick={() => { if (!window.confirm(`Delete the ${role.name} role?`)) return; router.delete(`/admin/roles/${role.id}`, { preserveScroll: true, onSuccess: () => notify('Role deleted'), onError }); }}>Delete role</button>}</div>
        {groups.map(group => <div key={group}><h3 className="admin-muted">{GROUPS[group] ?? group}</h3><div className="ops-permissions">{permissions.filter(permission => permission.group === group).map(permission => <label key={permission.code}><input type="checkbox" checked={role.isAdmin || draft.includes(permission.code)} disabled={role.isAdmin} onChange={() => toggle(permission.code)} />{LABELS[permission.code] ?? permission.code}</label>)}</div></div>)}
        <p className="ops-note">Tick what this role may open or do. Admin always has full access. Changes apply the next time each person loads a page.</p>
        {!role.isAdmin && <button className="admin-primary" disabled={!dirty} onClick={() => router.put(`/admin/roles/${role.id}`, { permissions: draft }, { preserveScroll: true, onSuccess: () => notify('Role saved'), onError })}>Save role</button>}
    </section>;
}
