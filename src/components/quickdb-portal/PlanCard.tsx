import type { ReactNode } from "react";
import { EXTENSION_TOOLS, PLAN_PERMISSIONS } from "@src/lib/qdb/catalog";
import type { CustomFeature } from "@src/lib/qdb/services/customFeatureService";
import type { PlanWithFeatures } from "@src/lib/qdb/services/types";
import { formatMoney, formatNumber } from "./format";
import { Badge } from "./ui";

/** What a plan unlocks, in the short form a plan card shows. */
function planHighlights(plan: PlanWithFeatures, customFeatures: readonly CustomFeature[]) {
    const enabled = new Set(plan.features.filter(f => f.enabled).map(f => f.featureKey));
    const tools = EXTENSION_TOOLS.filter(t => enabled.has(t.key));
    // Actions the plan withholds inside tools it includes (others don't matter to the member).
    const lockedActions = PLAN_PERMISSIONS.filter(p => !enabled.has(p.key) && p.tools.some(t => enabled.has(t)));
    const perks = customFeatures.filter(f => enabled.has(f.key));
    return { tools, lockedActions, perks };
}

export default function PlanCard({
    plan,
    customFeatures,
    current = false,
    selected = false,
    children,
}: {
    plan: PlanWithFeatures;
    customFeatures: readonly CustomFeature[];
    current?: boolean;
    /** The plan picked on the public plans page (or in the address), outlined with a "Selected" badge. */
    selected?: boolean;
    children?: ReactNode;
}) {
    const { tools, lockedActions, perks } = planHighlights(plan, customFeatures);
    const per = plan.billingInterval === "year" ? "/yr" : "/mo";

    return (
        <article
            className={`qdb-plan${current ? " qdb-plan-current" : selected ? " qdb-plan-selected" : ""}`}
            aria-label={`${plan.name} plan${selected && !current ? ", selected" : ""}`}
        >
            <div className="qdb-plan-top">
                <h3 className="qdb-h3">{plan.name}</h3>
                {current ? (
                    <Badge tone="green">Active</Badge>
                ) : selected ? (
                    <Badge tone="sky">Selected</Badge>
                ) : (
                    plan.badgeLabel && <Badge tone="teal">{plan.badgeLabel}</Badge>
                )}
            </div>
            <span className="qdb-plan-price">
                {formatMoney(plan.priceCents, plan.currency)}
                <small> {per}</small>
            </span>
            <p className="qdb-plan-desc">{plan.description || (plan.priceCents === 0 ? "No card needed." : "")}</p>
            <ul className="qdb-plan-features">
                <li>{plan.deviceLimit === 1 ? "1 device" : `${formatNumber(plan.deviceLimit)} devices`}</li>
                <li className={tools.length ? undefined : "off"}>
                    {tools.length === EXTENSION_TOOLS.length
                        ? `All ${tools.length} tools`
                        : `${tools.length} of ${EXTENSION_TOOLS.length} tools`}
                </li>
                {tools.length > 0 &&
                    (lockedActions.length === 0 ? (
                        <li>Every action inside them</li>
                    ) : (
                        <li className="off">Locked: {lockedActions.map(p => p.name.toLowerCase()).join(", ")}</li>
                    ))}
                {perks.map(f => (
                    <li key={f.key}>{f.name}</li>
                ))}
            </ul>
            {tools.length > 0 && (
                <details className="qdb-plan-tools">
                    <summary>Included tools</summary>
                    <ul>
                        {tools.map(t => (
                            <li key={t.key}>{t.name}</li>
                        ))}
                    </ul>
                </details>
            )}
            {children && <div className="qdb-plan-cta">{children}</div>}
        </article>
    );
}
