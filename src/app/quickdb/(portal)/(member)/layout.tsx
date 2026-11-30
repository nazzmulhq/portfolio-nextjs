import type { ReactNode } from "react";
import AppShell from "@src/components/quickdb-portal/AppShell";
import { memberNav } from "@src/components/quickdb-portal/nav";
import { getPortalPolicy, requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { plansVisibleToMembers } from "@src/lib/qdb/services/platformPolicyService";
import { hasAdminAccess } from "@src/lib/qdb/services/types";

export default async function MemberLayout({ children }: { children: ReactNode }) {
    const [session, policy] = await Promise.all([requireOnboardedPortalSession(), getPortalPolicy()]);
    const isAdmin = hasAdminAccess(session.user);

    return (
        <AppShell
            session={session}
            variant="member"
            nav={memberNav({ plansVisible: plansVisibleToMembers(policy) })}
            announcement={policy.announcement}
            maintenance={policy.maintenanceMode && isAdmin}
            showConsoleLink={isAdmin}
        >
            {children}
        </AppShell>
    );
}
