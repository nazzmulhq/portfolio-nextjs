import Link from "next/link";
import { PRIVACY_PAGE, REFUND_PAGE, TERMS_PAGE } from "@src/lib/qdb/legal";

/**
 * Terms · Privacy · Refunds under the member-facing auth cards (sign-in,
 * onboarding, the public plans page). Paddle's review wants all three reachable
 * from the site's navigation, next to where people buy.
 */
export default function LegalLinks() {
    return (
        <nav className="qdb-legal" aria-label="Legal">
            <Link href={TERMS_PAGE} prefetch={false}>
                Terms
            </Link>
            <Link href={PRIVACY_PAGE} prefetch={false}>
                Privacy
            </Link>
            <Link href={REFUND_PAGE} prefetch={false}>
                Refunds
            </Link>
        </nav>
    );
}
