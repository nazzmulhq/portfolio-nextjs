import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { Icon } from "@src/components/quickdb-portal/icons";
import { featureCell } from "@src/components/quickdb-portal/PlanCompare";
import { formatMoney, lowerFirst } from "@src/components/quickdb-portal/format";
import { Badge, CsrfInput } from "@src/components/quickdb-portal/ui";
import { EXTENSION_TOOLS, PLAN_PERMISSIONS, TOOL_CATEGORIES, type ToolCategory } from "@src/lib/qdb/catalog";
import type { CustomFeature } from "@src/lib/qdb/services/customFeatureService";
import { planOnSale } from "@src/lib/qdb/services/stripeService";
import type { PlanWithFeatures } from "@src/lib/qdb/services/types";

/**
 * Onboarding's plan choice: one form, one option per plan, one button. Each
 * option shows a small grid of the extension's tools (a row per tool group, a
 * square per tool, filled when the plan includes it) and what it adds over the
 * next cheaper plan. CSS `:has()` names the chosen plan in the button and
 * highlights its column in the comparison table below, so it needs no script.
 */

/** Plans are numbered for the CSS that follows the checked option (portal.css has rules for 0–9). */
const MAX_INDEXED = 10;
/** Gains listed by name; `gainsRemainder` words the rest. */
export const GAINS_SHOWN = 4;

const ROW_LABEL: Record<ToolCategory, string> = {
    Core: "Core",
    Productivity: "Productivity",
    Insights: "Insights",
    AI: "AI",
};

export type ToolState = "on" | "soon" | "off";

const toolState = (plan: PlanWithFeatures, key: string, now: number): ToolState => {
    const kind = featureCell(plan, key, now).kind;
    return kind === "no" ? "off" : kind === "soon" ? "soon" : "on";
};

export interface ToolCoverage {
    rows: { category: ToolCategory; tools: { key: string; name: string; state: ToolState }[] }[];
    included: number;
    total: number;
}

function coverage(state: (key: string) => ToolState): ToolCoverage {
    const rows = TOOL_CATEGORIES.map(category => ({
        category,
        tools: EXTENSION_TOOLS.filter(t => t.category === category).map(t => ({
            key: t.key,
            name: t.name,
            state: state(t.key),
        })),
    }));
    const included = rows.flatMap(r => r.tools).filter(t => t.state !== "off").length;
    return { rows, included, total: EXTENSION_TOOLS.length };
}

/** The plan's tools by group, for the grid. */
export function toolCoverage(plan: PlanWithFeatures, now = Date.now()): ToolCoverage {
    return coverage(key => toolState(plan, key, now));
}

/** A member's tools by group: `on` holds the tool keys their entitlements open right now. */
export function coverageFromKeys(on: ReadonlySet<string>): ToolCoverage {
    return coverage(key => (on.has(key) ? "on" : "off"));
}

export interface PlanGains {
    /** The next cheaper plan, or null for the cheapest. */
    base: string | null;
    /** Extras, then tools, the plan has and the base plan doesn't (all of them for the cheapest). */
    items: string[];
    /** Actions (permissions) the plan has and the base plan doesn't. */
    actions: string[];
}

/** What `plan` adds over the tools and actions a member already has (`have`). */
export function planGainsOver(
    plan: PlanWithFeatures,
    have: ReadonlySet<string>,
    baseName: string,
    customFeatures: readonly CustomFeature[],
    now = Date.now(),
): PlanGains {
    const gained = (key: string) => toolState(plan, key, now) !== "off" && !have.has(key);
    return {
        base: baseName,
        items: [
            ...customFeatures.filter(f => gained(f.key)).map(f => f.name),
            ...EXTENSION_TOOLS.filter(t => gained(t.key)).map(t => t.name),
        ],
        actions: PLAN_PERMISSIONS.filter(p => gained(p.key)).map(p => p.name),
    };
}

/** What each plan adds over the next cheaper one, keyed by plan id. */
export function planGains(
    plans: PlanWithFeatures[],
    customFeatures: readonly CustomFeature[],
    now = Date.now(),
): Map<string, PlanGains> {
    const byPrice = [...plans].sort((a, b) => a.priceCents - b.priceCents);
    const has = (p: PlanWithFeatures | undefined, key: string) => (p ? toolState(p, key, now) !== "off" : false);
    const out = new Map<string, PlanGains>();
    byPrice.forEach((plan, i) => {
        const base = i > 0 ? byPrice[i - 1] : undefined;
        const gained = (key: string) => has(plan, key) && !has(base, key);
        out.set(plan.id, {
            base: base?.name ?? null,
            items: [
                ...customFeatures.filter(f => gained(f.key)).map(f => f.name),
                ...EXTENSION_TOOLS.filter(t => gained(t.key)).map(t => t.name),
            ],
            actions: PLAN_PERMISSIONS.filter(p => gained(p.key)).map(p => p.name),
        });
    });
    return out;
}

const per = (plan: PlanWithFeatures) => (plan.billingInterval === "year" ? "year" : "month");

/** The line under a plan's gains: what didn't fit, in words. */
export function gainsRemainder(g: PlanGains): string | null {
    const moreItems = Math.max(0, g.items.length - GAINS_SHOWN);
    const parts: string[] = [];
    if (moreItems > 0) parts.push(`${moreItems} more ${moreItems === 1 ? "tool" : "tools"}`);
    if (g.actions.length === 1) {
        parts.push(`the ${lowerFirst(g.actions[0])} action`);
    } else if (g.actions.length > 1) {
        const examples = g.actions.slice(0, 2).map(lowerFirst).join(" and ");
        // "more" only where a cheaper plan already has some.
        parts.push(`${g.actions.length}${g.base ? " more" : ""} actions, such as ${examples}`);
    }
    if (parts.length === 0) return null;
    return `And ${parts.join(", plus ")}.`;
}

/** A row per tool group, a square per tool: filled when included, outlined when it opens later. */
export function CoverageGrid({ coverage: cov, large = false }: { coverage: ToolCoverage; large?: boolean }) {
    const { rows, included, total } = cov;
    const label = `${included} of ${total} tools. ${rows
        .map(r => `${ROW_LABEL[r.category]}: ${r.tools.filter(t => t.state !== "off").length} of ${r.tools.length}`)
        .join(". ")}.`;
    return (
        <span className={`qdb-cov${large ? " qdb-cov-lg" : ""}`} role="img" aria-label={label}>
            {rows.map(row => (
                <span className="qdb-cov-row" key={row.category}>
                    <span className="qdb-cov-label">{ROW_LABEL[row.category]}</span>
                    <span className="qdb-cov-cells">
                        {row.tools.map(t => (
                            <span key={t.key} className={`qdb-cov-cell qdb-cov-${t.state}`} title={t.name} />
                        ))}
                    </span>
                </span>
            ))}
        </span>
    );
}

export default function PlanPicker({
    plans,
    customFeatures,
    defaultCode,
    csrfToken,
    action,
    refundDays,
    paddle,
}: {
    plans: PlanWithFeatures[];
    customFeatures: readonly CustomFeature[];
    /** The option checked when the page opens. */
    defaultCode: string | null;
    csrfToken: string;
    /** Where the form posts `plan_code`. */
    action: string;
    refundDays: number;
    paddle: boolean;
}) {
    const gains = planGains(plans, customFeatures);

    const summary = (p: PlanWithFeatures) =>
        p.priceCents === 0
            ? `${p.name} is free. No card needed, and you can upgrade any time from Plan & billing.`
            : `${p.name} is ${formatMoney(p.priceCents, p.currency)} a ${per(p)}. You pay on the next page${
                  paddle ? ", through Paddle" : ""
              }, with a full refund within ${refundDays} days.`;

    return (
        <form method="post" action={action} className="qdb-pick">
            <CsrfInput token={csrfToken} />
            <fieldset className="qdb-pick-grid">
                <legend className="qdb-sr-only">Plan</legend>
                {plans.map((p, i) => {
                    const onSale = planOnSale(p);
                    const g = gains.get(p.id);
                    const rest = g ? gainsRemainder(g) : null;
                    const cov = toolCoverage(p);
                    return (
                        <label key={p.id} className={`qdb-pick-tile${onSale ? "" : " qdb-pick-off"}`}>
                            <input
                                type="radio"
                                name="plan_code"
                                value={p.code}
                                className="qdb-pick-radio"
                                data-i={index(i)}
                                defaultChecked={onSale && p.code === defaultCode}
                                disabled={!onSale}
                                required
                            />
                            <span className="qdb-pick-name">
                                {p.name}
                                {p.badgeLabel && <Badge tone="teal">{p.badgeLabel}</Badge>}
                            </span>
                            <span className="qdb-pick-price">
                                <span className="qdb-pick-amount">{formatMoney(p.priceCents, p.currency)}</span>
                                <span className="qdb-pick-per">
                                    {p.priceCents === 0 ? "No card needed" : `a ${per(p)}`}
                                </span>
                            </span>
                            {p.description && <span className="qdb-pick-desc">{p.description}</span>}
                            <CoverageGrid coverage={cov} />
                            <span className="qdb-pick-stats">
                                <span>
                                    <b>{cov.included}</b> of {cov.total} tools
                                </span>
                                <span>
                                    <b>{p.deviceLimit}</b> {p.deviceLimit === 1 ? "device" : "devices"}
                                </span>
                            </span>
                            {g && (g.items.length > 0 || g.actions.length > 0) ? (
                                <span className="qdb-pick-gains">
                                    <span className="qdb-pick-gains-title">
                                        {g.base ? `Everything in ${g.base}, plus` : "Includes"}
                                    </span>
                                    {g.items.slice(0, GAINS_SHOWN).map(item => (
                                        <span className="qdb-pick-gain" key={item}>
                                            <Icon name="check" />
                                            {item}
                                        </span>
                                    ))}
                                    {rest && <span className="qdb-pick-rest">{rest}</span>}
                                </span>
                            ) : (
                                g?.base && <span className="qdb-pick-gains-title">The same tools as {g.base}</span>
                            )}
                            {!onSale && <span className="qdb-pick-note">Not on sale yet</span>}
                        </label>
                    );
                })}
            </fieldset>
            <PickBar plans={plans} summary={summary} />
        </form>
    );
}

/** The `data-i` a plan's radio and texts share, for portal.css's `:has()` rules (0–9). */
const index = (i: number) => (i < MAX_INDEXED ? String(i) : undefined);

/**
 * The sticky bar under a plan choice: the checked plan's summary and one
 * submit button naming it. Every plan's text is in the page and CSS `:has()`
 * shows the checked one's, so `plans` must be in the same order as the radios'
 * `data-i` (onboarding's tiles, or the plans page's table headers).
 */
export function PickBar({
    plans,
    summary,
    hint = "Choose a plan above to continue.",
}: {
    plans: PlanWithFeatures[];
    summary: (plan: PlanWithFeatures) => string;
    /** Shown while nothing is checked. */
    hint?: string;
}) {
    return (
        <div className="qdb-pick-bar">
            <p className="qdb-pick-summary">
                {plans.map((p, i) =>
                    index(i) ? (
                        <span key={p.id} className="qdb-pick-show" data-i={index(i)}>
                            {summary(p)}
                        </span>
                    ) : null,
                )}
                <span className="qdb-pick-none">{hint}</span>
            </p>
            <SubmitButton pendingLabel="Continuing" className="qdb-pick-submit">
                {plans.map((p, i) =>
                    index(i) ? (
                        <span key={p.id} className="qdb-pick-show" data-i={index(i)}>
                            {p.priceCents === 0 ? `Start with ${p.name}` : `Continue with ${p.name}`}
                        </span>
                    ) : null,
                )}
                <span className="qdb-pick-generic">Continue</span>
            </SubmitButton>
        </div>
    );
}
