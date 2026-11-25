export type AccessContext = {
    isAdmin?: boolean;
    permissions?: string[];
};

export const canAccess = (access: AccessContext | undefined, permission: string): boolean =>
    Boolean(access?.isAdmin || access?.permissions?.includes(permission));

export const canAccessAny = (access: AccessContext | undefined, permissions: string[]): boolean =>
    Boolean(access?.isAdmin || permissions.some((permission) => access?.permissions?.includes(permission)));
