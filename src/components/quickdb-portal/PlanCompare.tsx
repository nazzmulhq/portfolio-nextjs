import type { ReactNode } from "react";
import {
    EXTENSION_TOOLS,
    PERMISSION_GROUPS,
    PLAN_PERMISSIONS,
    TOOL_CATEGORIES,
    type ToolCategory,
} from "@src/lib/qdb/catalog";
import type { CustomFeature } from "@src/lib/qdb/services/customFeatureService";
import type { PlanWithFeatures } from "@src/lib/qdb/services/types";
import { formatDate, formatMoney, formatNumber } from "./format";
import { Icon } from "./icons";
import { Badge } from "./ui";

/** One plan's answer for one row. */
export type CompareCell =
    | { kind: "yes" }
    | { kind: "no" }
    /** Included, switching on at a future date (the plan's date gate). */
    | { kind: "soon"; from: string }
    /** Included from a QuickDB version on. */
    | { kind: "version"; min: string }
    /** `long`: a sentence (the plan's description), set smaller and lighter. */
    | { kind: "text"; text: string; long?: boolean };

interface CompareRow {
    key: string;
    label: string;
    hint?: string;
    cells: CompareCell[];
}

export interface CompareSection {
    title: string;
    rows: CompareRow[];
}

const TOOL_SECTION: Record<ToolCategory, string> = {
    Core: "Core tools",
    Productivity: "Productivity tools",
    Insights: "Insights & monitoring",
    AI: "AI tools",
};

/** Whether `plan` includes feature `key` now, later, or from a version on (its gates). */
export function featureCell(plan: PlanWithFeatures, key: string, now = Date.now()): CompareCell {
    const f = plan.features.find(x => x.featureKey === key);
    if (!f || !f.enabled) return { kind: "no" };
    if (f.availableUntil && Date.parse(f.availableUntil) <= now) return { kind: "no" };
    if (f.availableFrom && Date.parse(f.availableFrom) > now) return { kind: "soon", from: f.availableFrom };
    if (f.minVersion) return { kind: "version", min: f.minVersion };
    return { kind: "yes" };
}

const cellKey = (c: CompareCell): string =>
    c.kind === "text" ? `t:${c.text}` : c.kind === "soon" ? `s:${c.from}` : c.kind === "version" ? `v:${c.min}` : c.kind;

/** Every plan gives the same answer: hidden by "Show only differences". */
export const rowIsSame = (row: { cells: CompareCell[] }): boolean =>
    row.cells.every(c => cellKey(c) === cellKey(row.cells[0]));

const per = (plan: PlanWithFeatures) => (plan.billingInterval === "year" ? "year" : "month");

/** The header radio's id, so the table's last row can choose the same plan. */
const radioId = (plan: PlanWithFeatures) => `qdb-plan-${plan.code}`;

/** The last row's control in select mode: a label for the header's radio, or why it can't be chosen. */
function FootChoice({ plan, reason }: { plan: PlanWithFeatures; reason: string | null }) {
    const cls = "qdb-btn qdb-btn-block qdb-btn-sm";
    if (reason) {
        return (
            <span className={`${cls} qdb-btn-muted`} aria-disabled="true">
                {reason}
            </span>
        );
    }
    return (
        <label htmlFor={radioId(plan)} className={`${cls} qdb-btn-secondary qdb-compare-foot-pick`}>
            Choose {plan.name}
        </label>
    );
}

/**
 * The rows of the comparison: plan basics, every tool by group, every action a
 * plan can lock by group, then the admin's custom features. Rows no plan
 * includes are left out.
 */
export function compareSections(
    plans: PlanWithFeatures[],
    customFeatures: readonly CustomFeature[],
    opts: { refundDays: number; now?: number },
): CompareSection[] {
    const now = opts.now ?? Date.now();
    const featureRow = (key: string, label: string, hint?: string): CompareRow => ({
        key,
        label,
        hint,
        cells: plans.map(p => featureCell(p, key, now)),
    });
    const anyIncluded = (row: CompareRow) => row.cells.some(c => c.kind !== "no");

    const about: CompareRow[] = plans.some(p => p.description.trim())
        ? [
              {
                  key: "about",
                  label: "About",
                  cells: plans.map(p =>
                      p.description.trim() ? { kind: "text", text: p.description.trim(), long: true } : { kind: "no" },
                  ),
              },
          ]
        : [];

    const basics: CompareSection = {
        title: "Plan",
        rows: [
            ...about,
            {
                key: "price",
                label: "Price",
                cells: plans.map(p => ({
                    kind: "text",
                    text: p.priceCents === 0 ? "Free" : `${formatMoney(p.priceCents, p.currency)} / ${per(p)}`,
                })),
            },
            {
                key: "billing",
                label: "Billing",
                cells: plans.map(p => ({
                    kind: "text",
                    text: p.priceCents === 0 ? "No card needed" : p.billingInterval === "year" ? "Yearly" : "Monthly",
                })),
            },
            {
                key: "devices",
                label: "Devices",
                hint: "Computers signed in at the same time",
                cells: plans.map(p => ({ kind: "text", text: formatNumber(p.deviceLimit) })),
            },
            {
                key: "refund",
                label: "Money-back guarantee",
                cells: plans.map(p =>
                    p.priceCents > 0 ? { kind: "text", text: `${opts.refundDays} days` } : { kind: "no" },
                ),
            },
            {
                key: "tools_count",
                label: "Tools included",
                cells: plans.map(p => ({
                    kind: "text",
                    text: `${EXTENSION_TOOLS.filter(t => featureCell(p, t.key, now).kind !== "no").length} of ${EXTENSION_TOOLS.length}`,
                })),
            },
        ],
    };

    const tools: CompareSection[] = TOOL_CATEGORIES.map(cat => ({
        title: TOOL_SECTION[cat],
        rows: EXTENSION_TOOLS.filter(t => t.category === cat)
            .map(t => featureRow(t.key, t.name, t.description))
            .filter(anyIncluded),
    }));

    const actions: CompareSection[] = PERMISSION_GROUPS.map(group => ({
        title: `Actions: ${group}`,
        rows: PLAN_PERMISSIONS.filter(p => p.group === group)
            .map(p => featureRow(p.key, p.name, p.description))
            .filter(anyIncluded),
    }));

    const extras: CompareSection = {
        title: "Extras",
        rows: customFeatures.map(f => featureRow(f.key, f.name, f.description || undefined)).filter(anyIncluded),
    };

    return [basics, ...tools, ...actions, extras].filter(s => s.rows.length > 0);
}

function Cell({ cell }: { cell: CompareCell }) {
    switch (cell.kind) {
        case "yes":
            return (
                <span className="qdb-cmp-yes">
                    <Icon name="check" aria-hidden="true" />
                    <span className="qdb-sr-only">Included</span>
                </span>
            );
        case "no":
            return (
                <span className="qdb-cmp-no">
                    <span aria-hidden="true">—</span>
                    <span className="qdb-sr-only">Not included</span>
                </span>
            );
        case "soon":
            return (
                <span className="qdb-cmp-yes">
                    <Icon name="check" aria-hidden="true" />
                    <span className="qdb-cmp-note">From {formatDate(cell.from)}</span>
                </span>
            );
        case "version":
            return (
                <span className="qdb-cmp-yes">
                    <Icon name="check" aria-hidden="true" />
                    <span className="qdb-cmp-note">QuickDB {cell.min}+</span>
                </span>
            );
        case "text":
            return <span className={cell.long ? "qdb-cmp-long" : "qdb-cmp-text"}>{cell.text}</span>;
    }
}

/**
 * Plans side by side: every tool and action, with each plan's buy button at the
 * top and bottom. "Show only differences" is a checkbox that CSS reads
 * (`:has()`), so it works without JavaScript.
 */
/**
 * Plan headers as one radio group (the public plans page): clicking a plan's
 * header chooses it, and portal.css tints its column and names it in the
 * page's PickBar through `:has()`, so it needs no script.
 */
export interface CompareSelect {
    /** The radio group's name: the form submits the chosen plan's code under it. */
    name: string;
    /** The plan checked when the page opens. */
    defaultCode: string | null;
    /** Why a plan can't be chosen ("Current plan", "Not on sale yet"), or null when it can. */
    unavailable: (plan: PlanWithFeatures) => string | null;
}

export default function PlanCompare({
    plans,
    customFeatures,
    refundDays,
    currentCode,
    action,
    select,
    showHeading = true,
}: {
    plans: PlanWithFeatures[];
    customFeatures: readonly CustomFeature[];
    refundDays: number;
    /** The signed-in member's running plan, marked in the header. */
    currentCode?: string | null;
    /** The plan's buy (or "Current plan" / "Not on sale yet") control; none in onboarding's picker. */
    action?: (plan: PlanWithFeatures) => ReactNode;
    /** Choose a plan in the table itself instead of a button per plan (wins over `action`). */
    select?: CompareSelect;
    /** False inside a disclosure that already names the table. */
    showHeading?: boolean;
}) {
    if (plans.length === 0) return null;
    const sections = compareSections(plans, customFeatures, { refundDays });

    // `data-col` lets onboarding's picker highlight the chosen plan's column (portal.css).
    const col = (i: number) => (i < 10 ? String(i) : undefined);
    return (
        <section
            className="qdb-compare"
            id="compare"
            aria-labelledby={showHeading ? "qdb-compare-heading" : undefined}
            aria-label={showHeading ? undefined : "Compare plans"}
        >
            <div className="qdb-compare-top">
                {showHeading && (
                    <h2 className="qdb-h2" id="qdb-compare-heading">
                        Compare plans
                    </h2>
                )}
                <label className="qdb-check qdb-compare-diff">
                    <input type="checkbox" id="qdb-compare-diff" />
                    <span>Show only differences</span>
                </label>
            </div>
            <div className="qdb-compare-scroll">
                {/* The plan count sizes the table (portal.css); the CSP forbids style attributes. */}
                <table className="qdb-compare-table" data-plans={Math.min(plans.length, 6)}>
                    <caption className="qdb-sr-only">What each QuickDB plan includes</caption>
                    <thead>
                        <tr>
                            <th scope="col" className="qdb-compare-corner">
                                <span className="qdb-sr-only">Feature</span>
                            </th>
                            {plans.map((p, i) => {
                                const head = (
                                    <>
                                        <span className="qdb-compare-name">
                                            {p.name}
                                            {currentCode === p.code ? (
                                                <Badge tone="green">Active</Badge>
                                            ) : (
                                                p.badgeLabel && <Badge tone="teal">{p.badgeLabel}</Badge>
                                            )}
                                        </span>
                                        <span className="qdb-compare-price">
                                            {formatMoney(p.priceCents, p.currency)}
                                            {p.priceCents > 0 && <small> / {per(p)}</small>}
                                        </span>
                                    </>
                                );
                                if (!select) {
                                    return (
                                        <th scope="col" key={p.id} className="qdb-compare-plan" data-col={col(i)}>
                                            {head}
                                            {action?.(p)}
                                        </th>
                                    );
                                }
                                const reason = select.unavailable(p);
                                return (
                                    <th scope="col" key={p.id} className="qdb-compare-plan" data-col={col(i)}>
                                        <label className="qdb-compare-choose">
                                            <input
                                                type="radio"
                                                name={select.name}
                                                value={p.code}
                                                id={radioId(p)}
                                                className="qdb-pick-radio qdb-compare-radio"
                                                data-i={col(i)}
                                                defaultChecked={!reason && p.code === select.defaultCode}
                                                disabled={Boolean(reason)}
                                                required
                                            />
                                            {head}
                                            <span className="qdb-compare-state">
                                                {reason ?? (
                                                    <>
                                                        <span className="qdb-compare-state-off">Choose</span>
                                                        <span className="qdb-compare-state-on">
                                                            <Icon name="check" />
                                                            Selected
                                                        </span>
                                                    </>
                                                )}
                                            </span>
                                        </label>
                                    </th>
                                );
                            })}
                        </tr>
                    </thead>
                    {sections.map(section => (
                        <tbody key={section.title} data-same={section.rows.every(rowIsSame) ? "true" : undefined}>
                            <tr className="qdb-compare-section">
                                <th scope="colgroup" colSpan={plans.length + 1}>
                                    {section.title}
                                </th>
                            </tr>
                            {section.rows.map(row => (
                                <tr key={row.key} data-same={rowIsSame(row) ? "true" : undefined}>
                                    <th scope="row">
                                        <span className="qdb-compare-label">{row.label}</span>
                                        {row.hint && <span className="qdb-compare-hint">{row.hint}</span>}
                                    </th>
                                    {row.cells.map((cell, i) => (
                                        <td key={plans[i].id} data-col={col(i)}>
                                            <Cell cell={cell} />
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    ))}
                    {(action || select) && (
                        <tfoot>
                            <tr>
                                <th scope="row">
                                    <span className="qdb-sr-only">Choose a plan</span>
                                </th>
                                {plans.map((p, i) => (
                                    <td key={p.id} data-col={col(i)}>
                                        <span className="qdb-compare-name">{p.name}</span>
                                        {select ? <FootChoice plan={p} reason={select.unavailable(p)} /> : action?.(p)}
                                    </td>
                                ))}
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>
        </section>
    );
}
