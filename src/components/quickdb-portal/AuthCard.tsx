import type { ReactNode } from "react";

interface AuthCardProps {
    title: string;
    subtitle?: string;
    wide?: boolean;
    step?: 1 | 2 | 3;
    vscodeActive?: boolean;
    errorMessage?: string | null;
    okMessage?: string | null;
    children: ReactNode;
}

export default function AuthCard({
    title,
    subtitle,
    wide = false,
    step,
    vscodeActive = false,
    errorMessage,
    okMessage,
    children,
}: AuthCardProps) {
    return (
        <main className="qdb-auth-wrap">
            <section className={wide ? "qdb-auth-card qdb-auth-card-wide" : "qdb-auth-card"}>
                <div className="qdb-brand">
                    {/* eslint-disable-next-line @next/next/no-img-element -- Avoids next/image inline style attr under strict CSP */}
                    <img
                        src="/images/quickdb-portal/quickdb-mark.webp"
                        alt="QuickDB"
                        className="qdb-brand-img"
                    />
                    <div>
                        <div className="qdb-brand-title">QuickDB Account Portal</div>
                        <div className="qdb-brand-sub">Zero-Trust Identity &amp; Extension Platform</div>
                    </div>
                </div>

                {vscodeActive && (
                    <div className="qdb-alert qdb-alert-info">
                        VS Code connection active — completing sign-in will securely return your session to VS Code.
                    </div>
                )}

                {step && (
                    <div className="qdb-steps" aria-label="Onboarding progress">
                        <div
                            className={`qdb-step-pill ${
                                step === 1 ? "qdb-step-pill-active" : "qdb-step-pill-done"
                            }`}
                        >
                            1. Terms &amp; Name
                        </div>
                        <div
                            className={`qdb-step-pill ${
                                step === 2
                                    ? "qdb-step-pill-active"
                                    : step > 2
                                      ? "qdb-step-pill-done"
                                      : ""
                            }`}
                        >
                            2. Role &amp; Profile
                        </div>
                        <div
                            className={`qdb-step-pill ${step === 3 ? "qdb-step-pill-active" : ""}`}
                        >
                            3. Subscribe Plan
                        </div>
                    </div>
                )}

                <h1 className="qdb-h1">{title}</h1>
                {subtitle && <p className="qdb-muted mt-1.5 mb-5">{subtitle}</p>}

                {errorMessage && <div className="qdb-alert qdb-alert-error">{errorMessage}</div>}
                {okMessage && <div className="qdb-alert qdb-alert-ok">{okMessage}</div>}

                {children}
            </section>
        </main>
    );
}
