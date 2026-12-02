import { FEATURE_DESCRIPTIONS } from "@src/lib/qdb/catalog";
import { PLAN_CURRENCIES, type AdminPlanRow } from "@src/lib/qdb/services/planCatalogService";
import SubmitButton from "./client/SubmitButton";
import { featureLabel } from "./PlanCard";
import { CsrfInput, Field, Panel, Switch } from "./ui";

/**
 * Create/edit form for a plan. Field names match planCatalogService.parsePlanForm.
 */
function gateSummary(f?: { availableFrom: string | null; availableUntil: string | null; minVersion: string | null }) {
    const parts: string[] = [];
    if (f?.availableFrom) parts.push(`from ${f.availableFrom.slice(0, 10)}`);
    if (f?.availableUntil) parts.push(`until ${f.availableUntil.slice(0, 10)}`);
    if (f?.minVersion) parts.push(`v${f.minVersion}+`);
    return parts.join(" · ");
}

export default function PlanForm({
    action,
    csrfToken,
    plan,
}: {
    action: string;
    csrfToken: string;
    plan?: AdminPlanRow;
}) {
    const featureMap = new Map(plan?.features.map(f => [f.featureKey, f]) ?? []);
    const price = plan ? (plan.priceCents / 100).toFixed(plan.priceCents % 100 === 0 ? 0 : 2) : "";

    return (
        <form method="post" action={action} className="qdb-stack">
            <CsrfInput token={csrfToken} />
            {plan && <input type="hidden" name="action" value="update" />}

            <div className="qdb-cols">
                <Panel title="Details" description="What members see on the plan card.">
                    <div className="qdb-form">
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
                                hint={plan ? "Codes can't change once a plan exists." : "Lowercase, used by the API and extension."}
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
                        </div>
                        <Field label="Description" htmlFor="description" hint="One sentence. Up to 300 characters.">
                            <textarea
                                id="description"
                                name="description"
                                rows={2}
                                maxLength={300}
                                defaultValue={plan?.description ?? ""}
                                className="qdb-textarea"
                            />
                        </Field>
                        <div className="qdb-form-grid">
                            <Field label="Badge" htmlFor="badge_label" hint="Optional, for example “Popular”. Highlights the card.">
                                <input
                                    id="badge_label"
                                    name="badge_label"
                                    maxLength={40}
                                    defaultValue={plan?.badgeLabel ?? ""}
                                    className="qdb-input"
                                />
                            </Field>
                            <Field label="Display order" htmlFor="sort_order" hint="Lower numbers appear first.">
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
                        <Switch
                            name="is_public"
                            title="Show to members"
                            description="Hidden plans can still be the default plan or be granted by an admin."
                            defaultChecked={plan?.isPublic ?? true}
                        />
                    </div>
                </Panel>

                <Panel title="Price and limits" description="Price changes apply to new checkouts; current subscribers keep their price until they renew.">
                    <div className="qdb-form">
                        <div className="qdb-form-grid-3">
                            <Field label="Price" htmlFor="price" hint="0 makes it free.">
                                <input
                                    id="price"
                                    name="price"
                                    required
                                    inputMode="decimal"
                                    pattern="\d{1,7}(\.\d{1,2})?"
                                    defaultValue={price}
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
                        </div>
                        <div className="qdb-form-grid">
                            <Field label="Devices" htmlFor="device_limit" hint="VS Code installs per member.">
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
                            <Field label="Cloud storage (MB)" htmlFor="storage_limit_mb" hint="1024 MB = 1 GB">
                                <input
                                    id="storage_limit_mb"
                                    name="storage_limit_mb"
                                    type="number"
                                    min={0}
                                    max={10000000}
                                    required
                                    defaultValue={plan?.storageLimitMb ?? 100}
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
                    </div>
                </Panel>
            </div>

            <Panel
                title="Features"
                description="Tick the features this plan includes and set a daily limit where it applies. Under Availability, a feature can open or close on a date, or need a minimum extension version. Saving updates every current subscriber."
                footer={
                    <>
                        <span className="qdb-hint">
                            Per-user overrides set by an admin are left as they are.
                        </span>
                        <SubmitButton pendingLabel="Saving">{plan ? "Save plan" : "Create plan"}</SubmitButton>
                    </>
                }
            >
                {Object.entries(FEATURE_DESCRIPTIONS).map(([key, description]) => {
                    const current = featureMap.get(key);
                    const gated = Boolean(current?.availableFrom || current?.availableUntil || current?.minVersion);
                    return (
                        <div key={key} className="qdb-feature-row">
                            <label className="qdb-check">
                                <input
                                    type="checkbox"
                                    name={`feature_${key}_enabled`}
                                    defaultChecked={current?.enabled ?? key === "basic_tools"}
                                />
                                <span className="qdb-switch-text">
                                    <span className="qdb-switch-title">{featureLabel(key)}</span>
                                    <span className="qdb-hint">{description}</span>
                                </span>
                            </label>
                            <Field label="Daily limit" htmlFor={`feature_${key}_limit`}>
                                <input
                                    id={`feature_${key}_limit`}
                                    name={`feature_${key}_limit`}
                                    type="number"
                                    min={0}
                                    placeholder="No limit"
                                    defaultValue={current?.limitValue ?? ""}
                                    className="qdb-input"
                                />
                            </Field>
                            <details className="qdb-gate" open={gated}>
                                <summary>
                                    <span>Availability</span>
                                    <span className="qdb-hint">
                                        {gated ? gateSummary(current) : "Always on while the plan includes it"}
                                    </span>
                                </summary>
                                <div className="qdb-gate-fields">
                                    <Field label="Available from (UTC)" htmlFor={`feature_${key}_from`} hint="Blank = already on.">
                                        <input
                                            id={`feature_${key}_from`}
                                            name={`feature_${key}_from`}
                                            type="datetime-local"
                                            defaultValue={current?.availableFrom?.slice(0, 16) ?? ""}
                                            className="qdb-input"
                                        />
                                    </Field>
                                    <Field label="Available until (UTC)" htmlFor={`feature_${key}_until`} hint="Blank = never ends.">
                                        <input
                                            id={`feature_${key}_until`}
                                            name={`feature_${key}_until`}
                                            type="datetime-local"
                                            defaultValue={current?.availableUntil?.slice(0, 16) ?? ""}
                                            className="qdb-input"
                                        />
                                    </Field>
                                    <Field label="Minimum extension version" htmlFor={`feature_${key}_minver`} hint="Like 1.4.0. Blank = any version.">
                                        <input
                                            id={`feature_${key}_minver`}
                                            name={`feature_${key}_minver`}
                                            type="text"
                                            inputMode="decimal"
                                            maxLength={17}
                                            placeholder="Any version"
                                            defaultValue={current?.minVersion ?? ""}
                                            className="qdb-input"
                                        />
                                    </Field>
                                </div>
                            </details>
                        </div>
                    );
                })}
            </Panel>
        </form>
    );
}
