import { EXTENSION_TOOLS, PERMISSION_GROUPS, PLAN_PERMISSIONS, TOOL_CATEGORIES } from "@src/lib/qdb/catalog";
import type { CustomFeature } from "@src/lib/qdb/services/customFeatureService";
import { PLAN_CURRENCIES, type AdminPlanRow } from "@src/lib/qdb/services/planCatalogService";
import PermissionFilter, { type ScopeChip } from "./client/PermissionFilter";
import SubmitButton from "./client/SubmitButton";
import { formatMoney, gateSummary } from "./format";
import { Icon, type IconName } from "./icons";
import { CsrfInput, Field, Switch, Tag } from "./ui";

/**
 * The plan form on Plans & permissions: details and price in a fold, then
 * every tool, action and custom feature as a switch, grouped in accordions.
 * Field names match planCatalogService.parsePlanForm. A new plan starts with
 * the core tools and every action on.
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

/** Action groups; Server and AI agents share one accordion. */
const ACTION_GROUPS: { id: string; title: string; icon: IconName; description: string; groups: string[] }[] = [
    {
        id: "connections",
        title: "Connections",
        icon: "database",
        description: "Add, edit and remove saved database connections.",
        groups: ["Connections"],
    },
    {
        id: "schema",
        title: "Schema changes",
        icon: "table",
        description: "Create, change, drop and empty databases, tables, views and indexes; see create scripts.",
        groups: ["Schema"],
    },
    {
        id: "users",
        title: "Users & privileges",
        icon: "users",
        description: "Create, change and drop database users and roles; grant and revoke privileges.",
        groups: ["Users & privileges"],
    },
    {
        id: "data",
        title: "Data",
        icon: "rows",
        description: "Add, edit, delete, clone, paste, filter and copy rows; import, restore, export and back up.",
        groups: ["Data"],
    },
    {
        id: "queries",
        title: "Saved queries & dashboards",
        icon: "code",
        description: "Save, change and delete queries and snippets; create, edit and delete dashboards.",
        groups: ["Queries", "Dashboards"],
    },
    {
        id: "charts",
        title: "Charts, diagrams & images",
        icon: "chart",
        description: "Chart table rows and results, save and delete charts and ER diagrams, and download images.",
        groups: ["Charts", "ER diagrams"],
    },
    {
        id: "jobs",
        title: "Jobs & monitoring",
        icon: "clock",
        description: "Create, edit, delete and run scheduled jobs; manage and clear Monitoring History.",
        groups: ["Jobs & monitoring"],
    },
    {
        id: "server",
        title: "Server & AI agents",
        icon: "server",
        description: "Stop other sessions, and let AI agents write through MCP.",
        groups: ["Server", "AI agents"],
    },
];

interface Item {
    key: string;
    name: string;
    description: string;
    scope: Scope;
    group: string;
    defaultOn: boolean;
}

type FeatureState = AdminPlanRow["features"][number];

function FeatureRow({ item, current, isNew }: { item: Item; current?: FeatureState; isNew: boolean }) {
    const on = current ? current.enabled : isNew && item.defaultOn;
    const gated = Boolean(current?.availableFrom || current?.availableUntil || current?.minVersion);
    const id = `feature_${item.key}`;
    return (
        <div
            className="qdb-perm"
            data-perm=""
            data-scope={item.scope}
            data-search={`${item.key} ${item.name} ${item.description}`.toLowerCase()}
        >
            <div className="qdb-perm-main">
                <code className="qdb-perm-key">{item.key}</code>
                <label className="qdb-perm-text" htmlFor={`${id}_enabled`}>
                    <span className="qdb-perm-label">{item.name}</span>
                    {item.description && <span className="qdb-perm-desc">{item.description}</span>}
                </label>
            </div>
            <div className="qdb-perm-ctl">
                <span className={`qdb-badge qdb-scope-${item.scope}`}>{SCOPE_LABEL[item.scope]}</span>
                <details className="qdb-when" data-set={gated ? "true" : undefined}>
                    <summary title={gated ? gateSummary(current) : "Availability: always on while the plan includes it"}>
                        <Icon name="clock" />
                        <span className="qdb-sr-only">Availability of {item.name}</span>
                    </summary>
                    <div className="qdb-when-pop">
                        <span className="qdb-label">Availability</span>
                        <Field label="Available from (UTC)" htmlFor={`${id}_from`} hint="Blank = already on.">
                            <input
                                id={`${id}_from`}
                                name={`${id}_from`}
                                type="datetime-local"
                                defaultValue={current?.availableFrom?.slice(0, 16) ?? ""}
                                className="qdb-input qdb-input-sm"
                            />
                        </Field>
                        <Field label="Available until (UTC)" htmlFor={`${id}_until`} hint="Blank = never ends.">
                            <input
                                id={`${id}_until`}
                                name={`${id}_until`}
                                type="datetime-local"
                                defaultValue={current?.availableUntil?.slice(0, 16) ?? ""}
                                className="qdb-input qdb-input-sm"
                            />
                        </Field>
                        <Field label="Minimum extension version" htmlFor={`${id}_minver`} hint="Like 1.4.0. Blank = any.">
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
                    </div>
                </details>
                <input
                    id={`${id}_enabled`}
                    type="checkbox"
                    role="switch"
                    className="qdb-toggle"
                    name={`${id}_enabled`}
                    defaultChecked={on}
                    data-group={item.group}
                />
            </div>
        </div>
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
        group: ACTION_GROUPS.find(g => g.groups.includes(p.group))?.id ?? "data",
        defaultOn: true,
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
                        <Group
                            key={category}
                            id={`tools-${category.toLowerCase()}`}
                            title={`${category} tools`}
                            description={TOOL_GROUPS[category].description}
                            icon={TOOL_GROUPS[category].icon}
                            items={items.tools.filter(t => t.group === `tools-${category.toLowerCase()}`)}
                            featureMap={featureMap}
                            isNew={isNew}
                            open={i === 0}
                        />
                    ))}
                    {ACTION_GROUPS.filter(g => PERMISSION_GROUPS.some(pg => g.groups.includes(pg))).map(g => (
                        <Group
                            key={g.id}
                            id={g.id}
                            title={g.title}
                            description={g.description}
                            icon={g.icon}
                            items={items.actions.filter(a => a.group === g.id)}
                            featureMap={featureMap}
                            isNew={isNew}
                            open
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
