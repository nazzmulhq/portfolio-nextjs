import Link from "next/link";
import type { ReactNode } from "react";
import HomeBackground from "@src/components/home/HomeBackground";
import AuthSqlConsole from "./client/AuthSqlConsole";
import { Flash } from "./Flash";
import { Icon } from "./icons";
import LegalLinks from "./LegalLinks";

interface Hero {
    badge: string;
    titleLead: string;
    titleAccent: string;
    pitch: string;
    pills: string[];
    foot: string;
}

const MEMBER_HERO: Hero = {
    badge: "85+ Engines · MCP Ready",
    titleLead: "Your databases,",
    titleAccent: "one sign-in away.",
    pitch: "Sign in once and the QuickDB extension, web portal and AI assistant all share the same account, devices and settings.",
    pills: ["85+ Databases", "AI SQL & MCP", "Passwordless Sync"],
    foot: "Passwordless by design · Single-use 15-minute sign-in links · Encrypted leases",
};

const ADMIN_HERO: Hero = {
    badge: "Admin Console · RBAC + 2FA",
    titleLead: "Run the whole workspace",
    titleAccent: "from one console.",
    pitch: "Plans and pricing, which tools and actions each plan unlocks, who can sign in, and every member's billing.",
    pills: ["Plan Catalog", "Access Policy", "Audit & 2FA"],
    foot: "Administrator role required · Cryptographic audit logs & 2FA protection",
};

function HeroAside({
    hero,
    variant,
}: {
    hero: Hero;
    variant: "member" | "admin";
}) {
    return (
        <aside className="qdb-auth-aside">
            <div className="qdb-auth-bg" aria-hidden="true">
                <HomeBackground forceDark contained />
                <div className="qdb-auth-dots" />
                <div className="qdb-auth-scrim" />
            </div>

            <div className="qdb-auth-aside-inner">
                <div className="qdb-auth-top">
                    <Brand />
                    <span className="qdb-auth-badge">
                        <span className="qdb-auth-badge-dot" aria-hidden="true" />
                        {hero.badge}
                    </span>
                </div>

                <div className="qdb-auth-pitch">
                    <h2 className="qdb-auth-title">
                        {hero.titleLead}{" "}
                        <span className="qdb-auth-title-accent">
                            {hero.titleAccent}
                        </span>
                    </h2>
                    <p className="qdb-muted">{hero.pitch}</p>

                    <ul className="qdb-auth-pills" aria-label="Highlights">
                        {hero.pills.map(label => (
                            <li key={label}>{label}</li>
                        ))}
                    </ul>

                    <AuthSqlConsole variant={variant} />
                </div>

                <p className="qdb-auth-foot">
                    <Icon name="lock" />
                    <span>{hero.foot}</span>
                </p>
            </div>
        </aside>
    );
}

function Brand({ href = "/quickdb" }: { href?: string }) {
    return (
        <Link href={href} className="qdb-brand">
            {/* Plain <img>: next/image emits an inline style that the strict CSP blocks. */}
            <img
                src="/images/quickdb-portal/quickdb-mark.webp"
                alt="QuickDB"
                width={48}
                height={48}
                className="qdb-brand-img"
            />
            <span>
                <span className="qdb-brand-name">QuickDB</span>
            </span>
        </Link>
    );
}

function Stepper({ steps, current }: { steps: string[]; current: number }) {
    return (
        <ol className="qdb-stepper" aria-label="Setup progress">
            {steps.map((label, i) => (
                <li
                    key={label}
                    className={`qdb-step${i < current ? " qdb-step-done" : i === current ? " qdb-step-current" : ""}`}
                    aria-current={i === current ? "step" : undefined}
                >
                    <span className="qdb-step-label">{label}</span>
                </li>
            ))}
        </ol>
    );
}

interface AuthCardProps {
    title: string;
    subtitle?: ReactNode;
    variant?: "member" | "admin";
    layout?: "split" | "centered" | "wide";
    steps?: { labels: string[]; current: number };
    vscodeActive?: boolean;
    notice?: ReactNode;
    errorMessage?: string | null;
    okMessage?: string | null;
    children: ReactNode;
}

export default function AuthCard({
    title,
    subtitle,
    variant = "member",
    layout = "centered",
    steps,
    vscodeActive = false,
    notice,
    errorMessage,
    okMessage,
    children,
}: AuthCardProps) {
    const body = (
        <>
            <div className="qdb-auth-head">
                <h1 className="qdb-h1">{title}</h1>
                {subtitle && <p className="qdb-muted">{subtitle}</p>}
            </div>
            {vscodeActive && (
                <div className="qdb-alert qdb-alert-info">
                    <Icon name="device" />
                    <span>Finishing here signs VS Code in automatically.</span>
                </div>
            )}
            {notice}
            <Flash ok={okMessage} error={errorMessage} />
            {children}
            {variant === "member" && <LegalLinks />}
        </>
    );

    if (layout === "split") {
        return (
            <main className="qdb-auth" data-variant={variant}>
                <HeroAside
                    hero={variant === "admin" ? ADMIN_HERO : MEMBER_HERO}
                    variant={variant}
                />
                <div className="qdb-auth-main">
                    <div className="qdb-auth-form">{body}</div>
                </div>
            </main>
        );
    }

    return (
        <main className="qdb-auth-centered" data-variant={variant}>
            <div className={layout === "wide" ? "qdb-auth-form qdb-auth-form-wide" : "qdb-card-solo"}>
                <Brand />
                {steps && <Stepper steps={steps.labels} current={steps.current} />}
                {body}
            </div>
        </main>
    );
}
