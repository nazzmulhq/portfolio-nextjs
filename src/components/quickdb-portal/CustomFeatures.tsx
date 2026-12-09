import { CUSTOM_FEATURE_PREFIX } from "@src/lib/qdb/catalog";
import type { CustomFeature } from "@src/lib/qdb/services/customFeatureService";
import SubmitButton from "./client/SubmitButton";
import { Icon } from "./icons";
import { CsrfInput, Field } from "./ui";

const ACTION = "/api/quickdb/admin/features/custom";

/** Admin-made features (perks on plan cards, or ids a coming extension release reads). */
export default function CustomFeatures({
    csrfToken,
    features,
    open,
}: {
    csrfToken: string;
    features: CustomFeature[];
    open: boolean;
}) {
    return (
        <details className="qdb-acc" id="custom" open={open}>
            <summary>
                <div className="qdb-acc-lead">
                    <span className="qdb-acc-icon">
                        <Icon name="gift" />
                    </span>
                    <span className="qdb-acc-text">
                        <span className="qdb-acc-title">
                            <span className="qdb-h3">Custom features</span>
                            <span className="qdb-tag">{features.length}</span>
                        </span>
                        <span className="qdb-acc-desc">
                            Perks like priority support, switched on per plan above. Deleting one removes it everywhere.
                        </span>
                    </span>
                </div>
                <span className="qdb-acc-side">
                    <Icon name="chevron" className="qdb-acc-chevron" />
                </span>
            </summary>
            <div className="qdb-acc-body">
                {features.map(f => (
                    <div key={f.id} className="qdb-perm">
                        <div className="qdb-perm-main">
                            <code className="qdb-perm-key">{f.key}</code>
                            <span className="qdb-perm-text">
                                <span className="qdb-perm-label">{f.name}</span>
                                {f.description && <span className="qdb-perm-desc">{f.description}</span>}
                            </span>
                        </div>
                        <div className="qdb-perm-ctl">
                            <details className="qdb-when">
                                <summary title={`Edit ${f.name}`}>
                                    <Icon name="gear" />
                                    <span className="qdb-sr-only">Edit {f.name}</span>
                                </summary>
                                <div className="qdb-when-pop">
                                    <form method="post" action={ACTION} className="qdb-form">
                                        <CsrfInput token={csrfToken} />
                                        <input type="hidden" name="action" value="update" />
                                        <input type="hidden" name="id" value={f.id} />
                                        <Field label="Name" htmlFor={`cf_name_${f.id}`}>
                                            <input
                                                id={`cf_name_${f.id}`}
                                                name="name"
                                                required
                                                minLength={2}
                                                maxLength={80}
                                                defaultValue={f.name}
                                                className="qdb-input qdb-input-sm"
                                            />
                                        </Field>
                                        <Field label="Description" htmlFor={`cf_desc_${f.id}`}>
                                            <textarea
                                                id={`cf_desc_${f.id}`}
                                                name="description"
                                                rows={2}
                                                maxLength={300}
                                                defaultValue={f.description}
                                                className="qdb-textarea"
                                            />
                                        </Field>
                                        <SubmitButton size="sm" pendingLabel="Saving">
                                            Save
                                        </SubmitButton>
                                    </form>
                                </div>
                            </details>
                            <form method="post" action={ACTION} className="qdb-inline-form">
                                <CsrfInput token={csrfToken} />
                                <input type="hidden" name="action" value="delete" />
                                <input type="hidden" name="id" value={f.id} />
                                <SubmitButton
                                    variant="danger"
                                    size="sm"
                                    confirmLabel="Delete everywhere?"
                                    pendingLabel="Deleting"
                                >
                                    Delete
                                </SubmitButton>
                            </form>
                        </div>
                    </div>
                ))}
                <form method="post" action={ACTION} className="qdb-acc-pad qdb-form">
                    <CsrfInput token={csrfToken} />
                    <input type="hidden" name="action" value="create" />
                    <span className="qdb-label">Add a feature</span>
                    <div className="qdb-form-grid">
                        <Field label="Name" htmlFor="cf_name">
                            <input
                                id="cf_name"
                                name="name"
                                required
                                minLength={2}
                                maxLength={80}
                                className="qdb-input"
                                placeholder="Priority support"
                            />
                        </Field>
                        <Field
                            label="Feature ID"
                            htmlFor="cf_key"
                            hint={`Lowercase letters, digits and _. Stored as ${CUSTOM_FEATURE_PREFIX}<id>; can't change later.`}
                        >
                            <input
                                id="cf_key"
                                name="key"
                                required
                                pattern="[a-z][a-z0-9_]{1,40}"
                                maxLength={41}
                                className="qdb-input qdb-data"
                                placeholder="priority_support"
                            />
                        </Field>
                        <Field label="Description" htmlFor="cf_description" hint="Optional. Up to 300 characters." className="qdb-span-2">
                            <textarea id="cf_description" name="description" rows={2} maxLength={300} className="qdb-textarea" />
                        </Field>
                    </div>
                    <div>
                        <SubmitButton variant="secondary" pendingLabel="Adding">
                            <Icon name="plus" />
                            Add feature
                        </SubmitButton>
                    </div>
                </form>
            </div>
        </details>
    );
}
