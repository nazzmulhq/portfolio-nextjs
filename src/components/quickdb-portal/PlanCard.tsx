import type { ReactNode } from "react";
import { EXTENSION_TOOLS, TOOL_CATEGORIES } from "@src/lib/qdb/catalog";
import type { PlanWithFeatures } from "@src/lib/qdb/services/types";
import { formatMoney, formatNumber } from "./format";
import { Badge } from "./ui";

function PlanPrice({ plan }: { plan: Pick<PlanWithFeatures, "priceCents" | "currency" | "billingInterval"> }) {
    if (plan.priceCents === 0) {
        return (
            <span className="qdb-plan-price">
                {formatMoney(0, plan.currency)}
                <small> no card needed</small>
            </span>
        );
    }
    return (
        <span className="qdb-plan-price">
            {formatMoney(plan.priceCents, plan.currency)}
            <small> per {plan.billingInterval === "year" ? "year" : "month"}</small>
        </span>
    );
}

export default function PlanCard({
    plan,
    current = false,
    children,
}: {
    plan: PlanWithFeatures;
    current?: boolean;
    children?: ReactNode;
}) {
    const enabled = new Set(plan.features.filter(f => f.enabled).map(f => f.featureKey));
    const tools = EXTENSION_TOOLS.filter(t => enabled.has(t.key));
    const classes = ["qdb-plan"];
    if (plan.badgeLabel) classes.push("qdb-plan-featured");
    if (current) classes.push("qdb-plan-current");

    return (
        <article className={classes.join(" ")} aria-label={`${plan.name} plan`}>
            <div className="qdb-plan-top">
                <h3 className="qdb-h2">{plan.name}</h3>
                {current ? (
                    <Badge tone="green">Current plan</Badge>
                ) : (
                    plan.badgeLabel && (
                        <Badge tone="green" plain>
                            {plan.badgeLabel}
                        </Badge>
                    )
                )}
            </div>
            <PlanPrice plan={plan} />
            {plan.description && <p className="qdb-muted qdb-small">{plan.description}</p>}
            <ul className="qdb-plan-features">
                <li>
                    {plan.deviceLimit === 1 ? "1 device" : `${formatNumber(plan.deviceLimit)} devices`}
                </li>
                {TOOL_CATEGORIES.map(category => {
                    const all = EXTENSION_TOOLS.filter(t => t.category === category).length;
                    const count = tools.filter(t => t.category === category).length;
                    return (
                        <li key={category} className={count ? undefined : "off"}>
                            {count === 0
                                ? `No ${category.toLowerCase()} tools`
                                : count === all
                                  ? `All ${all} ${category.toLowerCase()} tools`
                                  : `${count} of ${all} ${category.toLowerCase()} tools`}
                        </li>
                    );
                })}
            </ul>
            {tools.length > 0 && (
                <details className="qdb-plan-tools">
                    <summary>Every included tool</summary>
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
