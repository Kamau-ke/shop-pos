import { Check, CircleHelp } from 'lucide-react';
import type { PaymentMethod } from '../types';
import { money } from '../data/products';

interface PaymentModalProps {
    total: number;
    itemCount: number;
    method: PaymentMethod;
    tendered: string;
    reference: string;
    customerName: string;
    onCustomerName: (value: string) => void;
    onMethod: (method: PaymentMethod) => void;
    onTendered: (amount: string) => void;
    onReference: (value: string) => void;
    onClose: () => void;
    onConfirm: () => void;
}

export default function PaymentModal({
    total,
    itemCount,
    method,
    tendered,
    reference,
    customerName,
    onCustomerName,
    onMethod,
    onTendered,
    onReference,
    onClose,
    onConfirm,
}: PaymentModalProps) {
    const change = Math.max(0, (Number(tendered) || 0) - total);
    const methods: [PaymentMethod, string][] = [
        ['cash', 'Cash'],
        ['mpesa', 'M-Pesa'],
        ['credit', 'Credit'],
    ];
    if (method === 'mpesa')
        return (
            <div
                className="modal-backdrop"
                onMouseDown={(event) => {
                    if (event.target === event.currentTarget) onClose();
                }}
            >
                <section className="mpesa-modal wireframe-mpesa-modal">
                    <div className="mpesa-head">
                        <h2>Payment: M-Pesa</h2>
                        <button className="held-outline" onClick={onClose}>
                            Close
                        </button>
                    </div>
                    <strong className="mpesa-amount">{money(total)}</strong>
                    <p className="mpesa-instruction">Ask the customer to pay {money(total)}. Confirm once the payment arrives on the shop phone. You can also type the transaction code from the SMS (optional).</p>
                    <label className="field-label" htmlFor="mpesa-code">M-Pesa transaction code (optional)</label>
                    <input
                        className="reference-input"
                        id="mpesa-code"
                        value={reference}
                        onChange={(event) => onReference(event.target.value.toUpperCase())}
                        placeholder="e.g. QGH7XYZ123"
                        maxLength={10}
                        autoCapitalize="characters"
                    />
                    <button className="primary mpesa-confirm-button" disabled={reference.trim() !== '' && !/^[A-Z0-9]{10}$/.test(reference.trim())} onClick={onConfirm}>Confirm M-Pesa payment</button>
                </section>
            </div>
        );
    return (
        <div
            className="modal-backdrop"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <section className="payment-modal">
                <div className="modal-head">
                    <div>
                        <h2>Payment</h2>
                    </div>
                    <button className="held-outline" onClick={onClose}>
                        Close
                    </button>
                </div>
                <div className="payment-due">
                    <span>Amount due</span>
                    <strong>{money(total)}</strong>
                </div>
                <div className="payment-methods">
                    {methods.map(([value, label]) => (
                        <button
                            key={value}
                            className={`method-card ${method === value ? 'selected' : ''}`}
                            onClick={() => onMethod(value)}
                        >
                            <span className="method-icon">
                                {value === 'cash' ? (
                                    'KSh'
                                ) : value === 'mpesa' ? (
                                    'M'
                                ) : (
                                    'IOU'
                                )}
                            </span>
                            <span>{label}</span>
                            {method === value && (
                                <Check size={15} className="method-check" />
                            )}
                        </button>
                    ))}
                </div>
                {method === 'cash' ? (
                    <>
                        <label className="field-label" htmlFor="received">
                            Amount received
                        </label>
                        <div className="amount-input">
                            <span>KES</span>
                            <input
                                id="received"
                                type="number"
                                min="0"
                                value={tendered}
                                onChange={(event) =>
                                    onTendered(event.target.value)
                                }
                                autoFocus
                            />
                        </div>
                        <div className="quick-amounts">
                            {[
                                total,
                                Math.ceil(total / 50) * 50,
                                Math.ceil(total / 100) * 100,
                                Math.ceil(total / 500) * 500,
                            ]
                                .filter(
                                    (value, index, array) =>
                                        array.indexOf(value) === index,
                                )
                                .map((value) => (
                                    <button
                                        key={value}
                                        onClick={() =>
                                            onTendered(String(value))
                                        }
                                    >
                                        {value.toLocaleString('en-KE')}
                                    </button>
                                ))}
                        </div>
                        <div className="change-card">
                            <span>Change to return</span>
                            <strong
                                className={change > 0 ? 'change-positive' : ''}
                            >
                                {money(change)}
                            </strong>
                        </div>
                    </>
                ) : method === 'credit' ? (
                    <>
                        <div className="credit-note">
                            <CircleHelp size={17} /> Add this amount to the
                            customer's credit balance.
                        </div>
                        <label className="field-label" htmlFor="customer-name">
                            Customer name
                        </label>
                        <input
                            className="reference-input"
                            id="customer-name"
                            value={customerName}
                            onChange={(event) => onCustomerName(event.target.value)}
                            placeholder="Who is taking this on credit?"
                            autoFocus
                        />
                    </>
                ) : null}
                <div className="modal-summary">
                    <span>
                        {itemCount} items <span>·</span>{' '}
                        {method === 'cash' ? 'Cash payment' : 'Customer credit'}
                    </span>
                    <strong>{money(total)}</strong>
                </div>
                <button className="primary confirm-button" onClick={onConfirm}>
                    Confirm payment <span>→</span>
                </button>
                <p className="modal-shortcut">
                    Press <kbd>Enter</kbd> to confirm <span>·</span>{' '}
                    <kbd>Esc</kbd> to cancel
                </p>
            </section>
        </div>
    );
}
