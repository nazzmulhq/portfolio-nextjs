import type { Metadata } from "next";
import Link from "next/link";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import PaddleCheckout from "@src/components/quickdb-portal/client/PaddleCheckout";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { Icon } from "@src/components/quickdb-portal/icons";
import { getQdbConfig } from "@src/lib/qdb/config";
import { MEMBER_HOME, PUBLIC_PLANS } from "@src/lib/qdb/portalPaths";
import { paddleReady } from "@src/lib/qdb/services/paddleService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Checkout" };

const TXN_RE = /^txn_[a-z0-9]{10,40}$/;

/**
 * Paddle's checkout page, and the account's "default payment link" in Paddle:
 * Paddle sends people here with `?_ptxn=<transaction>` (our purchases add
 * `qdb=1`), and Paddle.js opens the payment overlay for it. It needs no sign-in:
 * a transaction id only lets someone pay that transaction. Its CSP allows
 * Paddle's hosts (`portalCsp` in src/proxy.ts).
 */
export default async function CheckoutPage({ searchParams }: PageProps<"/quickdb/checkout">) {
    const params = await searchParams;
    const transactionId = (firstParam(params._ptxn) || "").trim();
    const ours = firstParam(params.qdb) === "1";
    const cfg = getQdbConfig();

    return (
        <AuthCard
            title="Secure checkout"
            subtitle="Paddle, our reseller and Merchant of Record, takes the payment and adds any tax. QuickDB never sees your card."
        >
            {!paddleReady() ? (
                <div className="qdb-alert qdb-alert-warn">
                    <Icon name="alert" />
                    <span>Online payment isn&apos;t set up yet. Nothing was charged.</span>
                </div>
            ) : !TXN_RE.test(transactionId) ? (
                <>
                    <p className="qdb-muted">There&apos;s nothing to pay here. Choose a plan first.</p>
                    <Link href={PUBLIC_PLANS} className="qdb-btn qdb-btn-primary qdb-btn-block" prefetch={false}>
                        See plans
                    </Link>
                </>
            ) : (
                <PaddleCheckout
                    token={cfg.paddleClientToken}
                    environment={cfg.paddleEnvironment}
                    transactionId={transactionId}
                    successPath={
                        ours
                            ? `/quickdb/onboarding/step-3/complete?session_id=${encodeURIComponent(transactionId)}`
                            : null
                    }
                    backHref={ours ? `${MEMBER_HOME}?canceled=1` : PUBLIC_PLANS}
                />
            )}
        </AuthCard>
    );
}
