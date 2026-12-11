/**
 * The designation dropdown (onboarding "About your work" and Profile's job
 * title). "Other" reveals a text field, so any title still fits; the stored
 * value is plain text either way, as it always was.
 */
export const DESIGNATIONS = [
    "Software engineer",
    "Backend engineer",
    "Frontend engineer",
    "Full-stack engineer",
    "Mobile engineer",
    "Data engineer",
    "Data analyst",
    "Data scientist",
    "Machine learning engineer",
    "Database administrator",
    "DevOps / SRE engineer",
    "QA / test engineer",
    "Solutions architect",
    "Engineering manager",
    "Product manager",
    "Founder / CTO",
    "Consultant / freelancer",
    "Student",
    "Teacher / researcher",
] as const;

/** The dropdown value that reveals the free-text field. */
export const OTHER_DESIGNATION = "other";

/** The designation a form sent: the dropdown's choice, or the text typed under "Other". */
export function designationFromForm(form: Record<string, string | undefined>): string {
    const choice = (form.designation ?? "").trim();
    return choice === OTHER_DESIGNATION ? (form.designation_other ?? "").trim() : choice;
}
