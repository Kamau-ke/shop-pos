import { useState } from 'react';
import type { FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import type { Role } from '../../types/types';
import type { StaffMember } from './types';
import AdminTitle from '../../components/admin/AdminTitle';

export default function AdminStaff({
    staff,
    onSave,
    notify,
}: {
    staff: StaffMember[];
    onSave: (staff: StaffMember[]) => void;
    notify: (message: string) => void;
}) {
    const form = useForm({
        name: '',
        email: '',
        phone: '',
        role: 'cashier' as Role,
        password: '',
    });
    const add = (event: FormEvent) => {
        event.preventDefault();
        form.post('/admin/staff', {
            onSuccess: () => {
                form.reset();
                notify('Staff account created');
            },
        });
    };
    return (
        <>
            <AdminTitle title="Staff" />
            <div className="staff-layout">
                <section className="admin-card admin-table-card">
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Role</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {staff.map((member) => (
                                <tr key={member.id}>
                                    <td>{member.name}</td>
                                    <td>
                                        {member.role[0].toUpperCase() +
                                            member.role.slice(1)}
                                    </td>
                                    <td>
                                        {member.active ? 'Active' : 'Inactive'}
                                    </td>
                                    <td>
                                        {member.role === 'owner' ? (
                                            '–'
                                        ) : (
                                            <div className="staff-actions">
                                                <button
                                                    className="admin-link"
                                                    onClick={() => {
                                                        const name =
                                                            window.prompt(
                                                                'Staff name',
                                                                member.name,
                                                            );
                                                        if (name !== null)
                                                            onSave(
                                                                staff.map(
                                                                    (item) =>
                                                                        item.id ===
                                                                        member.id
                                                                            ? {
                                                                                  ...item,
                                                                                  name:
                                                                                      name.trim() ||
                                                                                      item.name,
                                                                              }
                                                                            : item,
                                                                ),
                                                            );
                                                    }}
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    className="admin-link"
                                                    onClick={() => {
                                                        const pin =
                                                            window.prompt(
                                                                `New PIN for ${member.name}`,
                                                                '',
                                                            );
                                                        if (
                                                            pin &&
                                                            pin.length >= 4
                                                        ) {
                                                            onSave(
                                                                staff.map(
                                                                    (item) =>
                                                                        item.id ===
                                                                        member.id
                                                                            ? {
                                                                                  ...item,
                                                                                  pin,
                                                                              }
                                                                            : item,
                                                                ),
                                                            );
                                                            notify('PIN reset');
                                                        } else if (pin)
                                                            notify(
                                                                'PIN must be at least 4 digits',
                                                            );
                                                    }}
                                                >
                                                    Reset PIN
                                                </button>
                                                <button
                                                    className="admin-link"
                                                    onClick={() => {
                                                        onSave(
                                                            staff.map((item) =>
                                                                item.id ===
                                                                member.id
                                                                    ? {
                                                                          ...item,
                                                                          active: !item.active,
                                                                      }
                                                                    : item,
                                                            ),
                                                        );
                                                        notify(
                                                            member.active
                                                                ? 'Staff deactivated'
                                                                : 'Staff activated',
                                                        );
                                                    }}
                                                >
                                                    {member.active
                                                        ? 'Deactivate'
                                                        : 'Activate'}
                                                </button>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </section>
                <form className="admin-card admin-form" onSubmit={add}>
                    <h2>Add staff</h2>
                    <label>
                        Name
                        <input
                            className="admin-input"
                            value={form.data.name}
                            onChange={(event) => form.setData('name', event.target.value)}
                            required
                        />
                    </label>
                    <label>
                        Email (optional)
                        <input
                            className="admin-input"
                            type="email"
                            value={form.data.email}
                            onChange={(event) => form.setData('email', event.target.value)}
                        />
                        {form.errors.email && <small className="form-error">{form.errors.email}</small>}
                    </label>
                    <label>
                        Phone (optional, required when no email is given)
                        <input className="admin-input" type="tel" value={form.data.phone} onChange={(event) => form.setData('phone', event.target.value)} />
                        {form.errors.phone && <small className="form-error">{form.errors.phone}</small>}
                    </label>
                    <label>
                        Role
                        <select
                            className="admin-input"
                            value={form.data.role}
                            onChange={(event) => form.setData('role', event.target.value as Role)}
                        >
                            <option value="cashier">Cashier</option>
                            <option value="supervisor">Supervisor</option>
                            <option value="manager">Manager</option>
                        </select>
                    </label>
                    <label>
                        Starting password or PIN
                        <input
                            className="admin-input"
                            type="password"
                            inputMode="numeric"
                            minLength={4}
                            value={form.data.password}
                            onChange={(event) => form.setData('password', event.target.value)}
                            required
                        />
                        {form.errors.password && <small className="form-error">{form.errors.password}</small>}
                    </label>
                    <button className="admin-primary full" disabled={form.processing}>{form.processing ? 'Adding…' : 'Add staff'}</button>
                </form>
            </div>
        </>
    );
}
