import Link from "next/link";
import { Icon } from "@src/components/quickdb-portal/icons";
import { withQuery } from "@src/components/quickdb-portal/ui";
import { REFUND_DAYS, REFUND_PAGE, TERMS_PAGE } from "@src/lib/qdb/legal";
import type { PlanWithFeatures } from "@src/lib/qdb/services/types";

/**
 * Pieces shared by the pages that sell plans with the comparison table: the
 * public plans page and onboarding step 3.
 */

export type PlanInterval = "month" | "year";

/**
 * Plans for one billing interval when both monthly and yearly paid plans exist
 * (free plans show under both); otherwise every plan and no switch.
 */
export function plansForInterval(
    plans: PlanWithFeatures[],
    requested: string | null | undefined,
    fallback: PlanInterval = "month",
): { shown: PlanWithFeatures[]; hasBoth: boolean; interval: PlanInterval } {
    const intervals = new Set(plans.filter(p => p.priceCents > 0).map(p => p.billingInterval));
    const hasBoth = intervals.has("month") && intervals.has("year");
    const interval: PlanInterval = requested === "year" || requested === "month" ? requested : fallback;
    const shown = hasBoth ? plans.filter(p => p.priceCents === 0 || p.billingInterval === interval) : plans;
    return { shown, hasBoth, interval };
}

/**
 * Monthly / Yearly links; each reloads `basePath` with `?interval=`, keeping
 * `query` (Plan & billing's picked plan) and jumping to `hash` when given.
 */
export function IntervalSwitch({
    basePath,
    interval,
    query = {},
    hash = "",
}: {
    basePath: string;
    interval: PlanInterval;
    query?: Record<string, string | undefined>;
    hash?: string;
}) {
    const href = (i: PlanInterval) => `${withQuery(basePath, { ...query, interval: i })}${hash}`;
    return (
        <nav className="qdb-seg qdb-seg-start" aria-label="Billing interval">
            <Link href={href("month")} aria-current={interval === "month" ? "true" : undefined} scroll={false}>
                Monthly
            </Link>
            <Link href={href("year")} aria-current={interval === "year" ? "true" : undefined} scroll={false}>
                Yearly
            </Link>
        </nav>
    );
}

/** Currency, refund, cancel and (under Paddle) reseller notes under the comparison. */
export function PlanFacts({ paddle }: { paddle: boolean }) {
    return (
        <ul className="qdb-plan-facts">
            <li>
                <Icon name="card" />
                <span>
                    Prices in US dollars{paddle ? "; sales tax or VAT is added at checkout where it applies" : ""}.
                </span>
            </li>
            <li>
                <Icon name="shield" />
                <span>
                    Full refund within {REFUND_DAYS} days of any payment.{" "}
                    <Link href={REFUND_PAGE} className="qdb-link" prefetch={false}>
                        Refund Policy
                    </Link>
                </span>
            </li>
            <li>
                <Icon name="clock" />
                <span>Cancel any time from Plan &amp; billing; you keep the plan until the period you paid for ends.</span>
            </li>
            {paddle && (
                <li>
                    <Icon name="shield" />
                    <span>
                        Paddle.com, our reseller and Merchant of Record, handles payment (card, PayPal, Apple Pay,
                        Google Pay) and tax.{" "}
                        <Link href={TERMS_PAGE} className="qdb-link" prefetch={false}>
                            Terms
                        </Link>
                    </span>
                </li>
            )}
        </ul>
    );
}
