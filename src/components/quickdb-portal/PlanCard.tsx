import type { ReactNode } from "react";
import type { PlanWithFeatures } from "@src/lib/qdb/services/types";
import { formatMoney, formatNumber, formatStorage } from "./format";
import { Badge } from "./ui";

export const FEATURE_LABELS: Record<string, string> = {
    basic_tools: "Schema explorer and query console",
    ai_generation: "AI SQL assistant",
    advanced_analysis: "Query profiler and index advisor",
    voice_assistant: "Voice assistant",
    team_features: "Team policies and governance",
    pets_companion: "Workspace companion",
};

export function featureLabel(key: string): string {
    return FEATURE_LABELS[key] ?? key;
}

export function PlanPrice({ plan }: { plan: Pick<PlanWithFeatures, "priceCents" | "currency" | "billingInterval"> }) {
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
    const features = [...plan.features].sort(
        (a, b) => Object.keys(FEATURE_LABELS).indexOf(a.featureKey) - Object.keys(FEATURE_LABELS).indexOf(b.featureKey),
    );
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
                <li>{formatStorage(plan.storageLimitMb)} cloud storage</li>
                {features.map(f => (
                    <li key={f.featureKey} className={f.enabled ? undefined : "off"}>
                        {featureLabel(f.featureKey)}
                        {f.enabled && f.limitValue !== null ? `, ${formatNumber(f.limitValue)} a day` : ""}
                    </li>
                ))}
            </ul>
            {children && <div className="qdb-plan-cta">{children}</div>}
        </article>
    );
}
