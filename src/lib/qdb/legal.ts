/**
 * QuickDB's legal pages (Terms, Privacy, Refunds) and the facts they state.
 * The pages live in the user guide (src/components/quickdb-docs/legalPages.ts)
 * so they are static and public; the portal links to them from here.
 *
 * Paddle's seller review reads these pages: the Terms must name the seller and
 * Paddle as Merchant of Record, the Refund Policy needs a 14-90 day window with
 * no "all sales final", and all three must be public and linked from the site.
 */

export const TERMS_PAGE = "/quickdb/legal/terms";
export const PRIVACY_PAGE = "/quickdb/legal/privacy";
export const REFUND_PAGE = "/quickdb/legal/refunds";

/** The version a member accepts in onboarding step 1 (users.terms_version). */
export const TERMS_VERSION = "v1.0";
/** Shown at the top of all three pages; change it with their wording. */
export const LEGAL_UPDATED = "12 December 2026";

/** Who sells QuickDB: a sole proprietor, so the legal name is a person. */
export const SELLER = {
    name: "Nazmul Haque",
    brand: "QuickDB",
    place: "Dhaka, Bangladesh",
    email: "nazmul2018s@gmail.com",
} as const;

/** Days after a payment within which a full refund is given, no reason needed. */
export const REFUND_DAYS = 30;
