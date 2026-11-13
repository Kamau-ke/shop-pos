import { useState } from 'react';
import type { FormEvent } from 'react';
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
    const [form, setForm] = useState({
        name: '',
        contact: '',
        role: 'cashier' as Role,
        pin: '',
    });
    const add = (event: FormEvent) => {
        event.preventDefault();
        if (form.pin.length < 4) {
            notify('Starting PIN must be at least 4 digits');
            return;
        }
        const next = [
            ...staff,
            {
                id: Date.now(),
                name: form.name.trim(),
                contact: form.contact.trim(),
                role: form.role,
                active: true,
                pin: form.pin,
            },
        ];
        onSave(next);
        setForm({ name: '', contact: '', role: 'cashier', pin: '' });
        notify('Staff member added');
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
                            value={form.name}
                            onChange={(event) =>
                                setForm({ ...form, name: event.target.value })
                            }
                            required
                        />
                    </label>
                    <label>
                        Phone or email
                        <input
                            className="admin-input"
                            value={form.contact}
                            onChange={(event) =>
                                setForm({
                                    ...form,
                                    contact: event.target.value,
                                })
                            }
                            required
                        />
                    </label>
                    <label>
                        Role
                        <select
                            className="admin-input"
                            value={form.role}
                            onChange={(event) =>
                                setForm({
                                    ...form,
                                    role: event.target.value as Role,
                                })
                            }
                        >
                            <option value="cashier">Cashier</option>
                            <option value="manager">Manager</option>
                        </select>
                    </label>
                    <label>
                        Starting PIN
                        <input
                            className="admin-input"
                            type="password"
                            inputMode="numeric"
                            minLength={4}
                            value={form.pin}
                            onChange={(event) =>
                                setForm({ ...form, pin: event.target.value })
                            }
                            required
                        />
                    </label>
                    <button className="admin-primary full">Add staff</button>
                </form>
            </div>
        </>
    );
}
