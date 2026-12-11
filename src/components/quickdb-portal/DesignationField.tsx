import { DESIGNATIONS, OTHER_DESIGNATION } from "@src/lib/qdb/designations";
import { Field } from "./ui";

/**
 * A designation dropdown, plus a text field that portal.css shows only while
 * "Other" is chosen (no script). A saved title that isn't in the list opens
 * on "Other" with the title in the text field. Routes read the pair with
 * `designationFromForm()`.
 */
export default function DesignationField({
    value,
    label = "Designation",
    hint,
    required = false,
}: {
    value: string | null | undefined;
    label?: string;
    hint?: string;
    required?: boolean;
}) {
    const current = (value ?? "").trim();
    const known = (DESIGNATIONS as readonly string[]).includes(current);
    const selected = !current ? "" : known ? current : OTHER_DESIGNATION;

    return (
        <>
            <Field label={label} htmlFor="designation" hint={hint}>
                <select id="designation" name="designation" defaultValue={selected} required={required} className="qdb-select">
                    <option value="" disabled={required}>
                        {required ? "Choose your designation" : "Not set"}
                    </option>
                    {DESIGNATIONS.map(d => (
                        <option key={d} value={d}>
                            {d}
                        </option>
                    ))}
                    <option value={OTHER_DESIGNATION}>Other (type it)</option>
                </select>
            </Field>
            <Field label="Your designation" htmlFor="designation_other" className="qdb-designation-other">
                <input
                    id="designation_other"
                    name="designation_other"
                    type="text"
                    maxLength={120}
                    autoComplete="organization-title"
                    defaultValue={known ? "" : current}
                    placeholder="Analytics lead, CTO, researcher"
                    className="qdb-input"
                />
            </Field>
        </>
    );
}
