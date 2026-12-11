import Link from "next/link";
import type { ReactNode } from "react";
import { Flash } from "./Flash";
import { Icon } from "./icons";
import LegalLinks from "./LegalLinks";

interface HeroRow {
    cells: string[];
}

interface Hero {
    title: string;
    pitch: string;
    query: ReactNode;
    columns: string[];
    rows: HeroRow[];
    footnote: string;
}

const MEMBER_HERO: Hero = {
    title: "Your databases, one sign-in away.",
    pitch: "Sign in once and the QuickDB extension, web portal and AI assistant all share the same account, devices and settings.",
    query: (
        <>
            <span className="kw">SELECT</span> feature, status{"\n"}
            <span className="kw">FROM</span>   workspace.features{"\n"}
            <span className="kw">WHERE</span>  owner = <span className="str">current_user()</span>;{" "}
            <span className="caret" />
        </>
    ),
    columns: ["feature", "status"],
    rows: [
        { cells: ["schema_explorer", "ready"] },
        { cells: ["query_console", "ready"] },
        { cells: ["ai_assistant", "ready"] },
        { cells: ["vscode_sync", "ready"] },
    ],
    footnote: "4 rows after sign-in",
};

const ADMIN_HERO: Hero = {
    title: "Run the whole workspace from here.",
    pitch: "Plans and pricing, which tools and actions each plan unlocks, who can sign in, and every member's billing.",
    query: (
        <>
            <span className="kw">SELECT</span> area, scope{"\n"}
            <span className="kw">FROM</span>   console.permissions{"\n"}
            <span className="kw">WHERE</span>  role = <span className="str">&apos;admin&apos;</span>;{" "}
            <span className="caret" />
        </>
    ),
    columns: ["area", "scope"],
    rows: [
        { cells: ["access_policy", "sign-in, sign-ups, plans"] },
        { cells: ["plan_catalog", "pricing, limits, features"] },
        { cells: ["members", "roles, devices, sessions"] },
        { cells: ["billing", "mrr, renewals, past due"] },
    ],
    footnote: "Requires an administrator role and 2FA when enabled",
};

function HeroAside({ hero }: { hero: Hero }) {
    return (
        <aside className="qdb-auth-aside">
            <Brand />
            <div className="qdb-auth-pitch">
                <p className="qdb-auth-title">{hero.title}</p>
                <p className="qdb-muted">{hero.pitch}</p>
                <div className="qdb-console" aria-hidden="true">
                    <div className="qdb-console-bar">
                        <span>quickdb</span>
                        <span>read-only</span>
                    </div>
                    <div className="qdb-console-query">{hero.query}</div>
                    <table className="qdb-console-table">
                        <thead>
                            <tr>
                                {hero.columns.map(c => (
                                    <th key={c}>{c}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {hero.rows.map(row => (
                                <tr key={row.cells[0]}>
                                    {row.cells.map((cell, i) => (
                                        <td key={cell} className={i === 1 && cell === "ready" ? "ok" : undefined}>
                                            {cell}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <div className="qdb-console-foot">{hero.footnote}</div>
                </div>
            </div>
            <p className="qdb-auth-foot">Passwordless by design. Links expire after 15 minutes and work once.</p>
        </aside>
    );
}

function Brand({ href = "/quickdb" }: { href?: string }) {
    return (
        <Link href={href} className="qdb-brand">
            {/* Plain <img>: next/image emits an inline style that the strict CSP blocks. */}
            <img src="/images/quickdb-portal/quickdb-mark.webp" alt="" className="qdb-brand-img" />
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
                <HeroAside hero={variant === "admin" ? ADMIN_HERO : MEMBER_HERO} />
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
