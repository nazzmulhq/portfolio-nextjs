import type { ReactNode } from "react";
import AppShell from "@src/components/quickdb-portal/AppShell";
import { adminNav } from "@src/components/quickdb-portal/nav";
import { getPortalPolicy, requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { hasAdminAccess } from "@src/lib/qdb/services/types";

export default async function AdminConsoleLayout({ children }: { children: ReactNode }) {
    const [session, policy] = await Promise.all([requireAdminPortalSession(), getPortalPolicy()]);

    return (
        <AppShell
            session={session}
            variant="admin"
            nav={adminNav(permission => hasAdminAccess(session.user, permission))}
            maintenance={policy.maintenanceMode}
        >
            {children}
        </AppShell>
    );
}
