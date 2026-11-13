import { useState } from 'react';
import { Check, CircleHelp, CreditCard, X } from 'lucide-react';
import type { PaymentMethod } from '../types';
import { money } from '../data/products';

interface PaymentModalProps {
    total: number;
    itemCount: number;
    method: PaymentMethod;
    tendered: string;
    reference: string;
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
    onMethod,
    onTendered,
    onReference,
    onClose,
    onConfirm,
}: PaymentModalProps) {
    const [phone, setPhone] = useState('0712 345 678');
    const [manualEntry, setManualEntry] = useState(false);
    const [promptNotice, setPromptNotice] = useState('');
    const change = Math.max(0, (Number(tendered) || 0) - total);
    const methods: [PaymentMethod, string][] = [
        ['cash', 'Cash'],
        ['mpesa', 'M-Pesa'],
        ['card', 'Card'],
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
                <section className="mpesa-modal">
                    <div className="mpesa-head">
                        <h2>Payment: M-Pesa</h2>
                        <button className="held-outline" onClick={onClose}>
                            Close
                        </button>
                    </div>
                    <strong className="mpesa-amount">{money(total)}</strong>
                    <div className="mpesa-columns">
                        <section className="mpesa-card">
                            <h3>A. Send prompt to customer</h3>
                            <label>
                                Customer phone number
                                <input
                                    className="admin-input"
                                    value={phone}
                                    onChange={(event) =>
                                        setPhone(event.target.value)
                                    }
                                    inputMode="tel"
                                />
                            </label>
                            <button
                                className="primary mpesa-send"
                                onClick={() =>
                                    setPromptNotice(
                                        `Prompt request prepared for ${phone}. Waiting for the customer to enter their PIN.`,
                                    )
                                }
                            >
                                Send prompt
                            </button>
                            <div
                                className={`mpesa-status ${promptNotice ? 'notice' : ''}`}
                            >
                                {promptNotice ||
                                    'Ready to send a payment prompt.'}
                            </div>
                            <div className="mpesa-left-actions">
                                <button
                                    className="held-outline"
                                    onClick={() =>
                                        setPromptNotice(
                                            'No new payment message has arrived yet.',
                                        )
                                    }
                                >
                                    Check status
                                </button>
                                <button
                                    className="held-outline"
                                    onClick={() => {
                                        setPromptNotice('');
                                        setManualEntry(false);
                                        onClose();
                                    }}
                                >
                                    Cancel
                                </button>
                            </div>
                        </section>
                        <section className="mpesa-card">
                            <h3>B. Customer pays till</h3>
                            <p className="mpesa-instruction">
                                Ask the customer to pay {money(total)} to Till
                                [TILL NO]
                            </p>
                            <div className="mpesa-status">
                                {reference.trim()
                                    ? 'Reference entered — verify payment before completing.'
                                    : 'Waiting for payment message…'}
                            </div>
                            {manualEntry ? (
                                <div className="mpesa-manual">
                                    <label>
                                        M-Pesa transaction code
                                        <input
                                            className="admin-input"
                                            value={reference}
                                            onChange={(event) =>
                                                onReference(
                                                    event.target.value.toUpperCase(),
                                                )
                                            }
                                            placeholder="e.g. QXY7K2L9PA"
                                            autoFocus
                                        />
                                    </label>
                                    <p>
                                        Confirm the payment in your M-Pesa
                                        account before completing the sale.
                                    </p>
                                    <div className="mpesa-received-actions">
                                        <button
                                            className="primary"
                                            disabled={!reference.trim()}
                                            onClick={onConfirm}
                                        >
                                            Confirm and complete
                                        </button>
                                        <button
                                            className="held-outline"
                                            onClick={() => onReference('')}
                                        >
                                            Not this one
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <button
                                    className="mpesa-manual-link"
                                    onClick={() => setManualEntry(true)}
                                >
                                    Enter code manually
                                </button>
                            )}
                        </section>
                    </div>
                    <div className="mpesa-footer">
                        <span>Prompt states:</span>
                        <i>Pending</i>
                        <i className="paid">Paid</i>
                        <i className="failed">Failed or cancelled</i>
                        <i className="timeout">Timed out</i>
                        <button
                            className="mpesa-method-back"
                            onClick={() => onMethod('cash')}
                        >
                            Other payment methods
                        </button>
                    </div>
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
                        <span className="eyebrow">CHECKOUT</span>
                        <h2>Take payment</h2>
                    </div>
                    <button
                        className="close-button"
                        onClick={onClose}
                        aria-label="Close"
                    >
                        <X size={18} />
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
                                ) : value === 'card' ? (
                                    <CreditCard size={17} />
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
                    <div className="credit-note">
                        <CircleHelp size={17} /> Add this amount to the
                        customer's credit balance.
                    </div>
                ) : (
                    <>
                        <label className="field-label" htmlFor="reference">
                            Card slip number
                        </label>
                        <input
                            className="reference-input"
                            id="reference"
                            value={reference}
                            onChange={(event) =>
                                onReference(event.target.value)
                            }
                            placeholder="Enter slip number"
                            autoFocus
                        />
                        <p className="input-note">
                            Enter the transaction reference to complete this
                            payment.
                        </p>
                    </>
                )}
                <div className="modal-summary">
                    <span>
                        {itemCount} items <span>·</span>{' '}
                        {method === 'cash'
                            ? 'Cash payment'
                            : method === 'card'
                              ? 'Card payment'
                              : 'Customer credit'}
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
