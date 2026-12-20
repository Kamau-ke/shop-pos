import { useState } from 'react';
import type { SettingsData } from './types';
import AdminTitle from '../../components/admin/AdminTitle';

export default function AdminSettings({
    settings,
    onSave,
}: {
    settings: SettingsData;
    onSave: (settings: SettingsData) => void;
}) {
    const [form, setForm] = useState<SettingsData>(settings);
    return (
        <>
            <AdminTitle title="Settings" />
            <form
                className="settings-form"
                onSubmit={(event) => {
                    event.preventDefault();
                    onSave(form);
                }}
            >
                <section className="admin-card">
                    <h2>Shop details</h2>
                    <label>
                        Shop name
                        <input
                            className="admin-input"
                            value={form.shopName}
                            onChange={(event) =>
                                setForm({
                                    ...form,
                                    shopName: event.target.value,
                                })
                            }
                        />
                    </label>
                    <label>
                        Address
                        <input
                            className="admin-input"
                            value={form.address}
                            onChange={(event) =>
                                setForm({
                                    ...form,
                                    address: event.target.value,
                                })
                            }
                        />
                    </label>
                    <label>
                        Phone
                        <input
                            className="admin-input"
                            value={form.phone}
                            onChange={(event) =>
                                setForm({ ...form, phone: event.target.value })
                            }
                        />
                    </label>
                </section>
                <section className="admin-card">
                    <h2>Receipt</h2>
                    <label>
                        Header text
                        <input
                            className="admin-input"
                            value={form.header}
                            onChange={(event) =>
                                setForm({ ...form, header: event.target.value })
                            }
                        />
                    </label>
                    <label>
                        Footer text
                        <input
                            className="admin-input"
                            value={form.footer}
                            onChange={(event) =>
                                setForm({ ...form, footer: event.target.value })
                            }
                        />
                    </label>
                    <div className="report-button-row">
                        <button
                            type="button"
                            className={`admin-outline ${form.paper === '80mm' ? 'selected' : ''}`}
                            onClick={() => setForm({ ...form, paper: '80mm' })}
                        >
                            80mm
                        </button>
                        <button
                            type="button"
                            className={`admin-outline ${form.paper === '58mm' ? 'selected' : ''}`}
                            onClick={() => setForm({ ...form, paper: '58mm' })}
                        >
                            58mm
                        </button>
                    </div>
                </section>
                <section className="admin-card">
                    <h2>Sales rules</h2>
                    <label className="admin-checkbox">
                        <input
                            type="checkbox"
                            checked={form.blockOutOfStock}
                            onChange={(event) =>
                                setForm({
                                    ...form,
                                    blockOutOfStock: event.target.checked,
                                })
                            }
                        />
                        Block sales when stock is 0
                    </label>
                    <label className="admin-checkbox">
                        <input
                            type="checkbox"
                            checked={form.allowDiscount}
                            onChange={(event) =>
                                setForm({
                                    ...form,
                                    allowDiscount: event.target.checked,
                                })
                            }
                        />
                        Allow cashiers to give discounts
                    </label>
                    <label>
                        Discount cashiers can give without approval (% of sale)
                        <input className="admin-input currency-input" type="number" min={0} max={100} step="0.5" value={form.maxDiscount ?? 0} onChange={(event) => setForm({ ...form, maxDiscount: Number(event.target.value) })} />
                    </label>
                    <label className="admin-checkbox">
                        <input type="checkbox" checked={form.vatRegistered ?? false} onChange={(event) => setForm({ ...form, vatRegistered: event.target.checked })} />
                        This shop is VAT registered
                    </label>
                    {form.vatRegistered && <>
                        <label>
                            VAT rate (%)
                            <input className="admin-input currency-input" type="number" min={0} max={100} step="0.5" value={form.vatRate ?? 16} onChange={(event) => setForm({ ...form, vatRate: Number(event.target.value) })} />
                        </label>
                        <label className="admin-checkbox">
                            <input type="checkbox" checked={form.pricesIncludeVat ?? true} onChange={(event) => setForm({ ...form, pricesIncludeVat: event.target.checked })} />
                            Selling prices already include VAT
                        </label>
                    </>}
                    <label>
                        Currency
                        <input
                            className="admin-input currency-input"
                            value={form.currency}
                            onChange={(event) =>
                                setForm({
                                    ...form,
                                    currency: event.target.value,
                                })
                            }
                        />
                    </label>
                </section>
                <button className="admin-primary">Save settings</button>
            </form>
        </>
    );
}
