import { EXTENSION_TOOLS, PERMISSION_GROUPS, PLAN_PERMISSIONS, TOOL_CATEGORIES, type ToolCategory } from "@src/lib/qdb/catalog";
import { evaluateGate } from "@src/lib/qdb/featureGates";
import type { CustomFeature } from "@src/lib/qdb/services/customFeatureService";
import { PLAN_CURRENCIES, type AdminPlanRow } from "@src/lib/qdb/services/planCatalogService";
import AvailabilityFields from "./client/AvailabilityFields";
import PermissionFilter, { type ScopeChip } from "./client/PermissionFilter";
import SubmitButton from "./client/SubmitButton";
import { formatMoney, gateSummary, gateTime } from "./format";
import { Icon, type IconName } from "./icons";
import { CsrfInput, Field, Switch, Tag } from "./ui";

/**
 * The plan form on Plans & permissions: details and price in a fold, then a
 * fold per tool category with each tool's switch and, nested under it, the
 * actions checked in that tool; custom features last. Field names match
 * planCatalogService.parsePlanForm. A new plan starts with the core tools and
 * every action on.
 */

export const PLAN_FORM_ID = "plan-form";
const LIST_ID = "plan-permissions";

type Scope = "tool" | "read" | "write" | "exec" | "perk";

const SCOPE_LABEL: Record<Scope, string> = {
    tool: "Tool",
    read: "Read",
    write: "Write",
    exec: "Execute",
    perk: "Perk",
};

/** What an action lets a member do to a database: read it out, change rows, or run DDL and server commands. */
const ACTION_SCOPE: Record<string, Scope> = {
    data_export: "read",
    data_filter: "read",
    data_copy: "read",
    schema_script: "read",
    visualization: "read",
    export_image: "read",
    data_clone: "write",
    data_paste: "write",
    // Saved queries, snippets and dashboards live in the member's own app, not the database.
    query_save: "write",
    query_edit: "write",
    query_delete: "write",
    dashboard_create: "write",
    dashboard_edit: "write",
    dashboard_delete: "write",
    connection_create: "write",
    connection_edit: "write",
    connection_delete: "write",
    chart_save: "write",
    chart_delete: "write",
    diagram_save: "write",
    diagram_edit: "write",
    diagram_delete: "write",
    job_create: "write",
    job_edit: "write",
    job_delete: "write",
    monitor_edit: "write",
    monitor_delete: "write",
    data_insert: "write",
    data_update: "write",
    data_delete: "write",
    data_import: "write",
    mcp_write: "write",
    schema_create: "exec",
    schema_alter: "exec",
    schema_drop: "exec",
    session_kill: "exec",
    user_manage: "exec",
    privilege_manage: "exec",
    job_run: "exec",
};

const TOOL_GROUPS: Record<string, { icon: IconName; description: string }> = {
    Core: { icon: "database", description: "Connections, the table grid, SQL Console, Query Builder, ERD and MCP." },
    Productivity: { icon: "bolt", description: "Compare, pivot, generate code and migrations, seed data and search." },
    Insights: { icon: "chart", description: "Profiling, health, monitoring, dashboards, scheduled jobs and privileges." },
    AI: { icon: "sparkle", description: "AI SQL, chat, advisor, data quality, schema descriptions and ML." },
};

interface Item {
    key: string;
    name: string;
    description: string;
    scope: Scope;
    group: string;
    defaultOn: boolean;
    /** Actions only: the tools it's checked in, its home tool first (catalog `tools`). */
    tools?: readonly string[];
}

type FeatureState = AdminPlanRow["features"][number];

const TOOL_NAME = new Map(EXTENSION_TOOLS.map(t => [t.key, t.name]));

/** "A", "A and B", "A, B and C". */
function listNames(names: readonly string[]): string {
    return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function isOn(item: Item, current: FeatureState | undefined, isNew: boolean): boolean {
    return current ? current.enabled : isNew && item.defaultOn;
}

/** Why an action shows a lock under a tool that's switched off: the tooltip on its lock icon. */
function lockedByToolText(tool: Item, others: readonly string[]): string {
    const why = `Locked in ${tool.name}: the tool is off on this plan, so members can't open it.`;
    return others.length > 0
        ? `${why} This switch still applies in ${listNames(others)}.`
        : `${why} Switch ${tool.name} on to use this action.`;
}

/**
 * One switch: a tool, an action or a custom feature. An action listed under
 * several tools is still one plan feature: every copy posts the same field and
 * PermissionFilter keeps them in step. Its home tool's copy holds the
 * availability settings; the others point there.
 */
function FeatureRow({
    item,
    current,
    isNew,
    inTool,
}: {
    item: Item;
    current?: FeatureState;
    isNew: boolean;
    /** The tool this action is listed under; unset for tools and custom features. */
    inTool?: Item;
}) {
    const on = isOn(item, current, isNew);
    const gated = Boolean(current?.availableFrom || current?.availableUntil || current?.minVersion);
    const id = `feature_${item.key}`;
    const home = item.tools?.[0];
    const isCopy = Boolean(inTool && home && home !== inTool.key);
    const inputId = isCopy && inTool ? `${id}_enabled-in-${inTool.key}` : `${id}_enabled`;
    const others = inTool ? (item.tools ?? []).filter(t => t !== inTool.key).map(t => TOOL_NAME.get(t) ?? t) : [];
    const lockText = inTool ? lockedByToolText(inTool, others) : "";
    return (
        <div
            className="qdb-perm"
            data-perm=""
            data-scope={item.scope}
            data-search={`${item.key} ${item.name} ${item.description}`.toLowerCase()}
        >
            <div className="qdb-perm-main">
                <code className="qdb-perm-key">{item.key}</code>
                <label className="qdb-perm-text" htmlFor={inputId}>
                    <span className="qdb-perm-label">{item.name}</span>
                    {item.description && <span className="qdb-perm-desc">{item.description}</span>}
                    {others.length > 0 && (
                        <span className="qdb-perm-also">One switch, also in {listNames(others)}</span>
                    )}
                </label>
            </div>
            <div className="qdb-perm-ctl">
                {inTool && (
                    <span className="qdb-perm-lock" title={lockText} role="img" aria-label={lockText}>
                        <Icon name="lock" />
                    </span>
                )}
                <span className={`qdb-badge qdb-scope-${item.scope}`}>{SCOPE_LABEL[item.scope]}</span>
                {isCopy && home ? (
                    <span
                        className="qdb-when-ref"
                        data-set={gated ? "true" : undefined}
                        title={`${gated ? `${gateSummary(current)}. ` : ""}Availability is set under ${TOOL_NAME.get(home) ?? home}.`}
                    >
                        <Icon name="clock" />
                    </span>
                ) : (
                    <Availability id={id} item={item} current={current} gated={gated} on={on} />
                )}
                <input
                    id={inputId}
                    type="checkbox"
                    role="switch"
                    className="qdb-toggle"
                    name={`${id}_enabled`}
                    defaultChecked={on}
                    data-key={item.key}
                    data-group={isCopy ? undefined : item.group}
                />
            </div>
        </div>
    );
}

/**
 * Where a feature's window stands right now, in one sentence for the top of
 * its availability popover. `now` defaults to when the page was rendered.
 */
function availabilityStatus(current: FeatureState | undefined, on: boolean, now: number = Date.now()): string {
    if (!on) return "Switched off on this plan: these settings apply once it's on.";
    const from = current?.availableFrom ?? null;
    const until = current?.availableUntil ?? null;
    if (!from && !until) return "On for every member of this plan, with no start or end date.";
    const state = evaluateGate({ availableFrom: from, availableUntil: until, minVersion: null }, new Date(now));
    if (state === "not_started") {
        return until
            ? `Off now. On from ${gateTime(from ?? "")} until ${gateTime(until)}.`
            : `Off now. On from ${gateTime(from ?? "")}.`;
    }
    if (state === "ended") return `Ended ${gateTime(until ?? "")}: off for every member of this plan.`;
    return until ? `On now, until ${gateTime(until)}.` : `On now, since ${gateTime(from ?? "")}.`;
}

/** The UTC time the page was rendered, as the popovers show it. */
function renderedAtUtc(now: number = Date.now()): string {
    return gateTime(new Date(now).toISOString());
}

/**
 * A feature's start date, end date and minimum extension version, in a native
 * popover: it opens under its clock, one at a time, and closes on Escape or a
 * click elsewhere, all without script. Its fields stay in the plan form, so
 * Save permissions posts them; AvailabilityFields adds Clear, the live clock
 * colour and opening a popover whose field is incomplete when the form is saved.
 */
function Availability({
    id,
    item,
    current,
    gated,
    on,
}: {
    id: string;
    item: Item;
    current?: FeatureState;
    gated: boolean;
    on: boolean;
}) {
    const popId = `${id}_when`;
    const title = gated ? `Availability: ${gateSummary(current)}` : "Availability: always on while the plan includes it";
    return (
        <span className="qdb-when" data-set={gated ? "true" : undefined}>
            <button
                type="button"
                className="qdb-when-btn"
                popoverTarget={popId}
                title={title}
                aria-label={`Availability of ${item.name}${gated ? `: ${gateSummary(current)}` : ""}`}
            >
                <Icon name="clock" />
            </button>
            <div id={popId} popover="auto" className="qdb-when-pop" role="group" aria-label={`Availability of ${item.name}`}>
                <div className="qdb-when-head">
                    <span className="qdb-label">Availability</span>
                    <span className="qdb-when-name">{item.name}</span>
                </div>
                <p className="qdb-when-status" data-gated={gated ? "true" : undefined}>
                    {availabilityStatus(current, on)}
                </p>
                <fieldset className="qdb-when-dates">
                    <legend className="qdb-label">Available (UTC)</legend>
                    <label htmlFor={`${id}_from`}>From</label>
                    <input
                        id={`${id}_from`}
                        name={`${id}_from`}
                        type="datetime-local"
                        defaultValue={current?.availableFrom?.slice(0, 16) ?? ""}
                        className="qdb-input qdb-input-sm"
                    />
                    <label htmlFor={`${id}_until`}>Until</label>
                    <input
                        id={`${id}_until`}
                        name={`${id}_until`}
                        type="datetime-local"
                        defaultValue={current?.availableUntil?.slice(0, 16) ?? ""}
                        className="qdb-input qdb-input-sm"
                    />
                    <span className="qdb-hint">
                        Blank = no limit. Fill in the time as well as the date. It was {renderedAtUtc()} when this page
                        loaded; open editors follow within seconds of a time passing.
                    </span>
                </fieldset>
                <Field
                    label="Minimum extension version"
                    htmlFor={`${id}_minver`}
                    hint="Like 1.4.0. Older extensions show it locked; the desktop app isn't checked."
                >
                    <input
                        id={`${id}_minver`}
                        name={`${id}_minver`}
                        type="text"
                        inputMode="decimal"
                        maxLength={17}
                        placeholder="Any version"
                        defaultValue={current?.minVersion ?? ""}
                        className="qdb-input qdb-input-sm"
                    />
                </Field>
                <div className="qdb-when-actions">
                    <span className="qdb-hint">Saved with Save permissions.</span>
                    <button type="button" className="qdb-btn qdb-btn-ghost qdb-btn-sm" data-gate-clear="">
                        Clear
                    </button>
                    <button
                        type="button"
                        className="qdb-btn qdb-btn-secondary qdb-btn-sm"
                        popoverTarget={popId}
                        popoverTargetAction="hide"
                    >
                        Done
                    </button>
                </div>
            </div>
        </span>
    );
}

/**
 * A tool's switch with the actions it's checked in nested under it. While the
 * tool is off (`data-off`) its actions show a lock: members can't open it, so
 * they can't use them there.
 */
function ToolBlock({
    tool,
    actions,
    featureMap,
    isNew,
}: {
    tool: Item;
    actions: Item[];
    featureMap: Map<string, FeatureState>;
    isNew: boolean;
}) {
    const toolOn = isOn(tool, featureMap.get(tool.key), isNew);
    const actionsOn = actions.filter(a => isOn(a, featureMap.get(a.key), isNew)).length;
    const offText = `${tool.name} is off on this plan, so members can't open it or use these actions in it. Actions shared with other tools still follow their switch there.`;
    return (
        <div className="qdb-tool" data-tool-block={tool.key} data-off={toolOn ? undefined : ""}>
            <FeatureRow item={tool} current={featureMap.get(tool.key)} isNew={isNew} />
            {actions.length > 0 && (
                <details className="qdb-tool-actions" data-tool-actions="" open>
                    <summary>
                        <Icon name="chevron" className="qdb-tool-chevron" />
                        <span className="qdb-tool-actions-title">Actions in {tool.name}</span>
                        <span className="qdb-tag" data-count={`in:${tool.key}`}>
                            {actionsOn}/{actions.length}
                        </span>
                        <span className="qdb-tool-off" title={offText}>
                            <Icon name="lock" />
                            Locked while {tool.name} is off
                        </span>
                    </summary>
                    <div className="qdb-tool-actions-body">
                        {actions.map(action => (
                            <FeatureRow
                                key={action.key}
                                item={action}
                                current={featureMap.get(action.key)}
                                isNew={isNew}
                                inTool={tool}
                            />
                        ))}
                    </div>
                </details>
            )}
        </div>
    );
}

/** The actions listed under `toolKey`, by action group (Connections, Schema, Data…), then catalog order. */
function actionsIn(toolKey: string, actions: Item[]): Item[] {
    const rank = (a: Item) => PERMISSION_GROUPS.indexOf(PLAN_PERMISSIONS.find(p => p.key === a.key)?.group ?? "Data");
    return actions
        .map((a, i) => ({ a, i }))
        .filter(({ a }) => a.tools?.includes(toolKey))
        .sort((x, y) => rank(x.a) - rank(y.a) || x.i - y.i)
        .map(({ a }) => a);
}

function ToolCategoryGroup({
    category,
    items,
    featureMap,
    isNew,
    open,
}: {
    category: ToolCategory;
    items: ReturnType<typeof planItems>;
    featureMap: Map<string, FeatureState>;
    isNew: boolean;
    open: boolean;
}) {
    const id = `tools-${category.toLowerCase()}`;
    const tools = items.tools.filter(t => t.group === id);
    const enabled = tools.filter(t => isOn(t, featureMap.get(t.key), isNew)).length;
    return (
        <details className="qdb-acc" data-perm-group="" open={open}>
            <summary>
                <div className="qdb-acc-lead">
                    <span className="qdb-acc-icon">
                        <Icon name={TOOL_GROUPS[category].icon} />
                    </span>
                    <span className="qdb-acc-text">
                        <span className="qdb-acc-title">
                            <span className="qdb-h3">{category} tools</span>
                            <span className="qdb-tag" data-count={id} title="Tools switched on">
                                {enabled}/{tools.length}
                            </span>
                        </span>
                        <span className="qdb-acc-desc">{TOOL_GROUPS[category].description}</span>
                    </span>
                </div>
                <span className="qdb-acc-side">
                    <button type="button" className="qdb-btn qdb-btn-secondary qdb-btn-sm" data-bulk={id}>
                        {enabled === tools.length ? "Disable all" : "Enable all"}
                    </button>
                    <Icon name="chevron" className="qdb-acc-chevron" />
                </span>
            </summary>
            <div className="qdb-acc-body">
                {tools.map(tool => (
                    <ToolBlock
                        key={tool.key}
                        tool={tool}
                        actions={actionsIn(tool.key, items.actions)}
                        featureMap={featureMap}
                        isNew={isNew}
                    />
                ))}
            </div>
        </details>
    );
}

function Group({
    id,
    title,
    description,
    icon,
    items,
    featureMap,
    isNew,
    open,
}: {
    id: string;
    title: string;
    description: string;
    icon: IconName;
    items: Item[];
    featureMap: Map<string, FeatureState>;
    isNew: boolean;
    open: boolean;
}) {
    const enabled = items.filter(i => {
        const current = featureMap.get(i.key);
        return current ? current.enabled : isNew && i.defaultOn;
    }).length;
    return (
        <details className="qdb-acc" data-perm-group="" open={open}>
            <summary>
                <div className="qdb-acc-lead">
                    <span className="qdb-acc-icon">
                        <Icon name={icon} />
                    </span>
                    <span className="qdb-acc-text">
                        <span className="qdb-acc-title">
                            <span className="qdb-h3">{title}</span>
                            <span className="qdb-tag" data-count={id}>
                                {enabled}/{items.length}
                            </span>
                        </span>
                        <span className="qdb-acc-desc">{description}</span>
                    </span>
                </div>
                <span className="qdb-acc-side">
                    <button type="button" className="qdb-btn qdb-btn-secondary qdb-btn-sm" data-bulk={id}>
                        {enabled === items.length ? "Disable all" : "Enable all"}
                    </button>
                    <Icon name="chevron" className="qdb-acc-chevron" />
                </span>
            </summary>
            <div className="qdb-acc-body">
                {items.map(item => (
                    <FeatureRow key={item.key} item={item} current={featureMap.get(item.key)} isNew={isNew} />
                ))}
            </div>
        </details>
    );
}

export function planItems(customFeatures: CustomFeature[]) {
    const tools: Item[] = EXTENSION_TOOLS.map(t => ({
        key: t.key,
        name: t.name,
        description: t.description,
        scope: "tool",
        group: `tools-${t.category.toLowerCase()}`,
        defaultOn: t.category === "Core",
    }));
    const actions: Item[] = PLAN_PERMISSIONS.map(p => ({
        key: p.key,
        name: p.name,
        description: p.description,
        scope: ACTION_SCOPE[p.key] ?? "write",
        group: "actions",
        defaultOn: true,
        tools: p.tools,
    }));
    const perks: Item[] = customFeatures.map(f => ({
        key: f.key,
        name: f.name,
        description: f.description,
        scope: "perk",
        group: "custom",
        defaultOn: false,
    }));
    return { tools, actions, perks, all: [...tools, ...actions, ...perks] };
}

function priceInput(plan?: AdminPlanRow): string {
    if (!plan) return "";
    return (plan.priceCents / 100).toFixed(plan.priceCents % 100 === 0 ? 0 : 2);
}

export default function PlanEditor({
    action,
    csrfToken,
    plan,
    customFeatures,
}: {
    action: string;
    csrfToken: string;
    plan?: AdminPlanRow;
    customFeatures: CustomFeature[];
}) {
    const isNew = !plan;
    const featureMap = new Map(plan?.features.map(f => [f.featureKey, f]) ?? []);
    const items = planItems(customFeatures);
    const count = (scope: Scope) => items.all.filter(i => i.scope === scope).length;
    const chips: ScopeChip[] = [
        { id: "all", label: "All", count: items.all.length },
        { id: "tool", label: "Tools", count: count("tool") },
        { id: "read", label: "Read", count: count("read") },
        { id: "write", label: "Write", count: count("write") },
        { id: "exec", label: "Execute", count: count("exec") },
        ...(items.perks.length ? [{ id: "perk", label: "Perks", count: items.perks.length }] : []),
    ];
    const priceSummary = plan
        ? `${plan.priceCents === 0 ? "Free" : `${formatMoney(plan.priceCents, plan.currency)} / ${plan.billingInterval === "year" ? "yr" : "mo"}`} · ${plan.deviceLimit} ${plan.deviceLimit === 1 ? "device" : "devices"}`
        : "Not saved yet";

    return (
        <form method="post" action={action} id={PLAN_FORM_ID} className="qdb-stack">
                <CsrfInput token={csrfToken} />
                <AvailabilityFields formId={PLAN_FORM_ID} />
                {plan && <input type="hidden" name="action" value="update" />}

                <details className="qdb-acc" open={isNew}>
                    <summary>
                        <div className="qdb-acc-lead">
                            <span className="qdb-acc-icon">
                                <Icon name="gear" />
                            </span>
                            <span className="qdb-acc-text">
                                <span className="qdb-acc-title">
                                    <span className="qdb-h3">Plan details & pricing</span>
                                    <Tag>{priceSummary}</Tag>
                                </span>
                                <span className="qdb-acc-desc">
                                    Name, price, billing period, devices and who sees the plan.
                                </span>
                            </span>
                        </div>
                        <span className="qdb-acc-side">
                            <Icon name="chevron" className="qdb-acc-chevron" />
                        </span>
                    </summary>
                    <div className="qdb-acc-body qdb-acc-pad qdb-form">
                        <div className="qdb-form-grid">
                            <Field label="Name" htmlFor="name">
                                <input
                                    id="name"
                                    name="name"
                                    required
                                    maxLength={60}
                                    defaultValue={plan?.name ?? ""}
                                    placeholder="Team"
                                    className="qdb-input"
                                />
                            </Field>
                            <Field
                                label="Code"
                                htmlFor="code"
                                hint={plan ? "Codes can't change once a plan exists." : "Lowercase; used by the API and extension."}
                            >
                                <input
                                    id="code"
                                    name="code"
                                    required={!plan}
                                    disabled={Boolean(plan)}
                                    pattern="[a-z0-9][a-z0-9_\-]{1,31}"
                                    defaultValue={plan?.code ?? ""}
                                    placeholder="team"
                                    className="qdb-input qdb-data"
                                />
                            </Field>
                            <Field
                                label="Description"
                                htmlFor="description"
                                hint="One sentence on the plan card. Up to 300 characters."
                                className="qdb-span-2"
                            >
                                <textarea
                                    id="description"
                                    name="description"
                                    rows={2}
                                    maxLength={300}
                                    defaultValue={plan?.description ?? ""}
                                    className="qdb-textarea"
                                />
                            </Field>
                        </div>
                        <div className="qdb-form-grid qdb-form-grid-3">
                            <Field label="Price" htmlFor="price" hint="0 makes it free.">
                                <input
                                    id="price"
                                    name="price"
                                    required
                                    inputMode="decimal"
                                    pattern="\d{1,7}(\.\d{1,2})?"
                                    defaultValue={priceInput(plan)}
                                    placeholder="19"
                                    className="qdb-input"
                                />
                            </Field>
                            <Field label="Currency" htmlFor="currency">
                                <select id="currency" name="currency" defaultValue={plan?.currency ?? "usd"} className="qdb-select">
                                    {PLAN_CURRENCIES.map(c => (
                                        <option key={c} value={c}>
                                            {c.toUpperCase()}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="Billed" htmlFor="billing_interval">
                                <select
                                    id="billing_interval"
                                    name="billing_interval"
                                    defaultValue={plan?.billingInterval === "year" ? "year" : "month"}
                                    className="qdb-select"
                                >
                                    <option value="month">Monthly</option>
                                    <option value="year">Yearly</option>
                                </select>
                            </Field>
                            <Field label="Devices" htmlFor="device_limit" hint="VS Code and desktop installs per member.">
                                <input
                                    id="device_limit"
                                    name="device_limit"
                                    type="number"
                                    min={1}
                                    max={1000}
                                    required
                                    defaultValue={plan?.deviceLimit ?? 1}
                                    className="qdb-input"
                                />
                            </Field>
                            <Field label="Badge" htmlFor="badge_label" hint="Optional, like “Popular”.">
                                <input
                                    id="badge_label"
                                    name="badge_label"
                                    maxLength={40}
                                    defaultValue={plan?.badgeLabel ?? ""}
                                    className="qdb-input"
                                />
                            </Field>
                            <Field label="Display order" htmlFor="sort_order" hint="Lower numbers come first.">
                                <input
                                    id="sort_order"
                                    name="sort_order"
                                    type="number"
                                    min={-1000}
                                    max={1000}
                                    defaultValue={plan?.sortOrder ?? 50}
                                    className="qdb-input"
                                />
                            </Field>
                        </div>
                        <Field
                            label="Paddle price ID"
                            htmlFor="paddle_price_id"
                            hint="Needed to sell a paid plan through Paddle. Paddle charges this price, so it must match the price, currency and billing interval above (checked when you save)."
                        >
                            <input
                                id="paddle_price_id"
                                name="paddle_price_id"
                                defaultValue={plan?.paddlePriceId ?? ""}
                                placeholder="pri_01h8xce4x86pq3eppcmsch3nx"
                                className="qdb-input qdb-data"
                            />
                        </Field>
                        <Field
                            label="Stripe price ID"
                            htmlFor="stripe_price_id"
                            hint="Optional. When set, Stripe charges that price instead of the amount above, so keep them in sync."
                        >
                            <input
                                id="stripe_price_id"
                                name="stripe_price_id"
                                defaultValue={plan?.stripePriceId ?? ""}
                                placeholder="price_1Pq..."
                                className="qdb-input qdb-data"
                            />
                        </Field>
                        <div>
                            <Switch
                                name="is_public"
                                title="Show to members"
                                description="Hidden plans can still be the default plan or be granted by an admin."
                                defaultChecked={plan?.isPublic ?? true}
                            />
                            {!plan?.isDefault && (
                                <Switch
                                    name="make_default"
                                    title="Default plan for new sign-ups"
                                    description="New members get this plan when they sign up. In “Plan required” mode it's always offered on the plan step."
                                />
                            )}
                        </div>
                    </div>
                </details>

                <PermissionFilter
                    formId={PLAN_FORM_ID}
                    listId={LIST_ID}
                    chips={chips}
                    placeholder="Filter tools or action IDs (e.g. data_update)…"
                />

                <section id={LIST_ID} className="qdb-acc-group" aria-label="Tools and actions">
                    {TOOL_CATEGORIES.map((category, i) => (
                        <ToolCategoryGroup
                            key={category}
                            category={category}
                            items={items}
                            featureMap={featureMap}
                            isNew={isNew}
                            open={i === 0}
                        />
                    ))}
                    {items.perks.length > 0 && (
                        <Group
                            id="custom"
                            title="Custom features"
                            description="Perks shown on the plan card, added under Custom features below."
                            icon="gift"
                            items={items.perks}
                            featureMap={featureMap}
                            isNew={isNew}
                            open={false}
                        />
                    )}
                </section>

                <div className="qdb-card qdb-card-tight qdb-card-row">
                    <span className="qdb-hint">
                        A locked action shows a lock in the extension and desktop app (or is hidden, under Access &
                        sign-in) and is refused there, in the SQL Console and through AI agents. Saving updates every
                        current member of the plan.
                    </span>
                    <SubmitButton pendingLabel="Saving">{plan ? "Save permissions" : "Create plan"}</SubmitButton>
                </div>
        </form>
    );
}
