import type { Role } from '../../types/types';

export type AdminSection =
    | 'Dashboard'
    | 'Products'
    | 'Low stock'
    | 'Almost expiry'
    | 'Reports'
    | 'Operations'
    | 'End of day'
    | 'Staff'
    | 'Settings';
export interface StaffMember {
    id: number;
    name: string;
    contact: string;
    email?: string | null;
    phone?: string | null;
    role: Role;
    active: boolean;
    pin?: string;
}
export interface SettingsData {
    shopName: string;
    address: string;
    phone: string;
    header: string;
    footer: string;
    paper: string;
    blockOutOfStock: boolean;
    allowDiscount: boolean;
    currency: string;
    vatRegistered?: boolean;
    vatRate?: number;
    pricesIncludeVat?: boolean;
    maxDiscount?: number;
}
