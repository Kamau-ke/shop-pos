import type { ReactNode } from 'react';

export default function AdminTitle({
    title,
    right,
}: {
    title: string;
    right?: ReactNode;
}) {
    return (
        <div className="admin-title-row">
            <h1>{title}</h1>
            {right}
        </div>
    );
}
