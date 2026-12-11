import Link from "next/link";
import type { ReactNode } from "react";
import { ADMIN_PLANS } from "@src/lib/qdb/portalPaths";
import {
    PADDLE_KEY_PERMISSIONS,
    type PaddleSetupStatus,
} from "@src/lib/qdb/services/paddleSetupService";
import SubmitButton from "./client/SubmitButton";
import { formatMoney } from "./format";
import { Icon } from "./icons";
import { Badge, CsrfInput } from "./ui";

const ACTION = "/api/quickdb/admin/paddle";
const OPEN = `${ADMIN_PLANS}?panel=payments#payments`;

type StepState = "done" | "todo" | "error" | "waiting";

function Step({ n, state, title, children }: { n: number; state: StepState; title: string; children: ReactNode }) {
    return (
        <li className="qdb-setup-step" data-state={state}>
            <span className="qdb-setup-mark" aria-hidden="true">
                {state === "done" ? <Icon name="check" /> : state === "error" ? <Icon name="alert" /> : n}
            </span>
            <div className="qdb-setup-body">
                <p className="qdb-setup-title">
                    {title}
                    <span className="qdb-sr-only">
                        {state === "done" ? " (done)" : state === "error" ? " (needs attention)" : " (to do)"}
                    </span>
                </p>
                {children}
            </div>
        </li>
    );
}

function StepButton({ csrfToken, action, planId, children }: { csrfToken: string; action: string; planId?: string; children: ReactNode }) {
    return (
        <form method="post" action={ACTION} className="qdb-setup-action">
            <CsrfInput token={csrfToken} />
            <input type="hidden" name="action" value={action} />
            {planId && <input type="hidden" name="plan_id" value={planId} />}
            <SubmitButton size="sm" variant="secondary" pendingLabel="Working">
                {children}
            </SubmitButton>
        </form>
    );
}

/**
 * Admin Plans → Paddle setup: a checklist run against Paddle's API, with a
 * button for each step the portal can do itself. The checks call Paddle, so
 * they run only when the section is opened from its link (`?panel=payments`).
 */
export default function PaddleSetup({
    csrfToken,
    status,
    open,
}: {
    csrfToken: string;
    /** null until the section is opened (no Paddle calls on every page view). */
    status: PaddleSetupStatus | null;
    open: boolean;
}) {
    const live = status?.environment === "production";
    const connected = Boolean(
        status && status.apiKeySet && status.clientTokenSet && status.clientTokenMatches && status.api?.ok,
    );
    const link = status?.paymentLink;
    const linkDone = Boolean(link?.ok && link.value.current === link.value.expected);
    const hook = status?.webhook;
    const hookDone = Boolean(
        hook?.ok && hook.value.id && hook.value.active && hook.value.missingEvents.length === 0 && hook.value.envSecretMatches !== false,
    );
    const paid = status?.plans.filter(p => p.plan.isPublic) ?? [];
    const pricesDone = paid.length > 0 && paid.every(p => p.state === "ok");
    const doneCount = [connected, linkDone, hookDone, pricesDone].filter(Boolean).length;

    return (
        <details className="qdb-acc" id="payments" open={open}>
            <summary>
                <div className="qdb-acc-lead">
                    <span className="qdb-acc-icon">
                        <Icon name="card" />
                    </span>
                    <span className="qdb-acc-text">
                        <span className="qdb-acc-title">
                            <span className="qdb-h3">Paddle setup</span>
                            {status && (
                                <Badge tone={doneCount === 4 ? "green" : "amber"}>
                                    {doneCount === 4 ? "Ready" : `${doneCount} of 4 done`}
                                </Badge>
                            )}
                            {status?.apiKeySet && <Badge tone={live ? "teal" : "sky"}>{live ? "Live" : "Sandbox"}</Badge>}
                        </span>
                        <span className="qdb-acc-desc">
                            Connect Paddle so members can buy paid plans: checks your account and does the setup in
                            Paddle for you.
                        </span>
                    </span>
                </div>
                <span className="qdb-acc-side">
                    <Icon name="chevron" className="qdb-acc-chevron" />
                </span>
            </summary>
            <div className="qdb-acc-body qdb-acc-pad">
                {!status ? (
                    <p className="qdb-setup-desc">
                        <Link href={OPEN} className="qdb-link" scroll={false}>
                            Check Paddle setup
                        </Link>{" "}
                        to see what&apos;s done and finish the rest.
                    </p>
                ) : (
                    <ol className="qdb-setup">
                        <Step n={1} state={connected ? "done" : status.api && !status.api.ok ? "error" : "todo"} title="Connect your Paddle account">
                            {connected ? (
                                <p className="qdb-setup-desc">
                                    Connected to Paddle {live ? "live" : "sandbox"}. Members pay through Paddle&apos;s
                                    checkout{live ? "." : " (test cards only until you switch to live keys)."}
                                </p>
                            ) : (
                                <>
                                    {status.api && !status.api.ok && <p className="qdb-setup-error">{status.api.message}</p>}
                                    {status.apiKeySet && status.clientTokenSet && !status.clientTokenMatches && (
                                        <p className="qdb-setup-error">
                                            The client-side token is for {live ? "sandbox" : "live"}, but the API key is
                                            for {live ? "live" : "sandbox"}. Use a pair from the same Paddle account.
                                        </p>
                                    )}
                                    <p className="qdb-setup-desc">
                                        In Paddle ({live ? "vendors.paddle.com" : "sandbox-vendors.paddle.com for testing"}),
                                        open Developer tools → Authentication and create:
                                    </p>
                                    <ul className="qdb-setup-list">
                                        <li>
                                            An <b>API key</b> with these permissions:{" "}
                                            {PADDLE_KEY_PERMISSIONS.map((p, i) => (
                                                <span key={p}>
                                                    <code>{p}</code>
                                                    {i < PADDLE_KEY_PERMISSIONS.length - 1 ? ", " : "."}
                                                </span>
                                            ))}
                                        </li>
                                        <li>
                                            A <b>client-side token</b>.
                                        </li>
                                    </ul>
                                    <p className="qdb-setup-desc">
                                        Add them to the server&apos;s environment as <code>QUICKDB_PADDLE_API_KEY</code>
                                        {status.apiKeySet ? " (set)" : ""} and <code>QUICKDB_PADDLE_CLIENT_TOKEN</code>
                                        {status.clientTokenSet ? " (set)" : ""} (Hostinger: Websites → Node.js →
                                        Environment variables), then redeploy and check again.
                                    </p>
                                </>
                            )}
                        </Step>

                        <Step
                            n={2}
                            state={!connected ? "waiting" : linkDone ? "done" : link && !link.ok ? "error" : "todo"}
                            title="Default payment link"
                        >
                            {!connected ? (
                                <p className="qdb-setup-desc">After step 1.</p>
                            ) : link && !link.ok ? (
                                <>
                                    <p className="qdb-setup-error">{link.message}</p>
                                    <StepButton csrfToken={csrfToken} action="payment_link">
                                        Try again
                                    </StepButton>
                                </>
                            ) : link && linkDone ? (
                                <p className="qdb-setup-desc">
                                    Paddle&apos;s links (like a member updating their card) open <code>{link.value.expected}</code>.
                                </p>
                            ) : (
                                link && (
                                    <>
                                        <p className="qdb-setup-desc">
                                            Paddle needs it before it takes any payment.{" "}
                                            {link.value.current ? (
                                                <>
                                                    It&apos;s <code>{link.value.current}</code> now.
                                                </>
                                            ) : (
                                                "It isn't set yet."
                                            )}
                                            {live && " Live accounts need this domain approved first (Paddle → Checkout → Website approval)."}
                                        </p>
                                        <StepButton csrfToken={csrfToken} action="payment_link">
                                            Set it to {link.value.expected}
                                        </StepButton>
                                    </>
                                )
                            )}
                        </Step>

                        <Step
                            n={3}
                            state={!connected ? "waiting" : hookDone ? "done" : hook && !hook.ok ? "error" : "todo"}
                            title="Payment notifications"
                        >
                            {!connected ? (
                                <p className="qdb-setup-desc">After step 1.</p>
                            ) : hook && !hook.ok ? (
                                <p className="qdb-setup-error">{hook.message}</p>
                            ) : (
                                hook && (
                                    <>
                                        <p className="qdb-setup-desc">
                                            {hookDone
                                                ? "Paddle tells QuickDB about payments, renewals and cancellations at "
                                                : "Paddle has to tell QuickDB about payments, renewals and cancellations, at "}
                                            <code>{hook.value.expected}</code>.
                                            {hookDone &&
                                                (status.webhookSecretInEnv
                                                    ? " Its secret is in QUICKDB_PADDLE_WEBHOOK_SECRET."
                                                    : " QuickDB reads its secret from Paddle.")}
                                        </p>
                                        {hook.value.id && !hook.value.active && (
                                            <p className="qdb-setup-error">The destination exists but is turned off.</p>
                                        )}
                                        {hook.value.id && hook.value.missingEvents.length > 0 && (
                                            <p className="qdb-setup-error">
                                                It doesn&apos;t send: {hook.value.missingEvents.join(", ")}.
                                            </p>
                                        )}
                                        {hook.value.envSecretMatches === false && (
                                            <p className="qdb-setup-error">
                                                <code>QUICKDB_PADDLE_WEBHOOK_SECRET</code> doesn&apos;t match this
                                                destination&apos;s secret, so every notification is rejected. Remove the
                                                variable (QuickDB then reads the secret from Paddle) or copy the right one.
                                            </p>
                                        )}
                                        {(!hook.value.id || !hook.value.active || hook.value.missingEvents.length > 0) && (
                                            <StepButton csrfToken={csrfToken} action="webhook">
                                                {hook.value.id ? "Turn it on with every event" : "Create it in Paddle"}
                                            </StepButton>
                                        )}
                                    </>
                                )
                            )}
                        </Step>

                        <Step
                            n={4}
                            state={!connected ? "waiting" : pricesDone ? "done" : paid.some(p => p.state === "mismatch") ? "error" : "todo"}
                            title="A Paddle price for each paid plan"
                        >
                            {!connected ? (
                                <p className="qdb-setup-desc">After step 1.</p>
                            ) : status.plans.length === 0 ? (
                                <p className="qdb-setup-desc">There are no paid plans yet. Give a plan a price above.</p>
                            ) : (
                                <>
                                    <p className="qdb-setup-desc">
                                        A plan is on sale once it has a Paddle price with the same amount, currency and
                                        billing period. QuickDB creates the product and price in Paddle for you.
                                    </p>
                                    <ul className="qdb-setup-plans">
                                        {status.plans.map(({ plan, state, message }) => (
                                            <li key={plan.id}>
                                                <span className="qdb-setup-plan">
                                                    <b>{plan.name}</b> {formatMoney(plan.priceCents, plan.currency)} a{" "}
                                                    {plan.billingInterval}
                                                    {!plan.isPublic && <Badge tone="slate">Hidden</Badge>}
                                                </span>
                                                <span className="qdb-setup-plan-state">
                                                    {state === "ok" ? (
                                                        <>
                                                            <Icon name="check" /> <code>{plan.paddlePriceId}</code>
                                                        </>
                                                    ) : state === "mismatch" ? (
                                                        <span className="qdb-setup-error">{message}</span>
                                                    ) : (
                                                        "No Paddle price yet"
                                                    )}
                                                </span>
                                                {state !== "ok" && (
                                                    <StepButton csrfToken={csrfToken} action="price" planId={plan.id}>
                                                        {state === "mismatch" ? "Create a matching price" : "Create in Paddle"}
                                                    </StepButton>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                </>
                            )}
                        </Step>
                    </ol>
                )}
                {status && doneCount === 4 && (
                    <p className="qdb-setup-desc qdb-setup-foot">
                        {live
                            ? "Everything is set. Paid plans are on sale."
                            : "Everything is set. Buy a plan with one of Paddle's sandbox test cards to try it, then check Users & billing. For real payments, switch the two variables to live keys and run these steps again."}
                    </p>
                )}
                {status && (
                    <p className="qdb-setup-desc qdb-setup-foot">
                        <Link href={OPEN} className="qdb-link" scroll={false}>
                            Check again
                        </Link>
                    </p>
                )}
            </div>
        </details>
    );
}
