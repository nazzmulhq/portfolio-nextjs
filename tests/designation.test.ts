import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import DesignationField from "../src/components/quickdb-portal/DesignationField";
import { designationFromForm, DESIGNATIONS, OTHER_DESIGNATION } from "../src/lib/qdb/designations";
import { accountProfileSchema, onboardingStep2Schema } from "../src/lib/qdb/sanitize";

const render = (value: string | null, required = false) =>
    renderToStaticMarkup(createElement(DesignationField, { value, required }));

describe("Designation dropdown", () => {
    it("reads the dropdown, or the text typed under Other", () => {
        assert.equal(designationFromForm({ designation: "Data analyst" }), "Data analyst");
        assert.equal(designationFromForm({ designation: OTHER_DESIGNATION, designation_other: "  Analytics lead " }), "Analytics lead");
        assert.equal(designationFromForm({ designation: OTHER_DESIGNATION }), "");
        assert.equal(designationFromForm({}), "");
    });

    it("every listed designation passes both forms' validation", () => {
        for (const d of DESIGNATIONS) {
            const base = { organization: "Acme", csrf_token: "x".repeat(16) };
            assert.ok(onboardingStep2Schema.safeParse({ ...base, designation: d }).success, d);
            assert.ok(accountProfileSchema.safeParse({ ...base, name: "Ada", designation: d }).success, d);
        }
        // "Other" left empty is refused in onboarding, where a designation is required.
        assert.equal(
            onboardingStep2Schema.safeParse({ designation: "", organization: "Acme", csrf_token: "x".repeat(16) }).success,
            false,
        );
    });

    it("reopens a saved title: listed ones in the dropdown, others under Other", () => {
        const listed = render("Data engineer");
        assert.match(listed, /<option value="Data engineer" selected="">/);
        assert.match(listed, /name="designation_other"[^>]*value=""/);

        const custom = render("Chief data wrangler");
        assert.match(custom, /<option value="other" selected="">/);
        assert.match(custom, /name="designation_other"[^>]*value="Chief data wrangler"/);

        const required = render(null, true);
        assert.match(required, /<select[^>]*required=""/);
        assert.match(required, /<option value="" disabled="" selected="">Choose your designation<\/option>/);
    });
});
