"use client";

import { Fragment, useEffect, useState, useSyncExternalStore } from "react";

type TokenKind = "kw" | "fn" | "str" | "num" | "punc" | "plain";

interface SqlToken {
    text: string;
    kind: TokenKind;
}

interface SqlScenario {
    id: string;
    tab: string;
    badge: string;
    sql: string;
    columns: string[];
    rows: string[][];
    okCol: number;
    timing: string;
    footnote: string;
}

const MEMBER_SCENARIOS: SqlScenario[] = [
    {
        id: "workspace",
        tab: "workspace.sql",
        badge: "PostgreSQL · read-only",
        sql: [
            "SELECT feature, status",
            "FROM   workspace.features",
            "WHERE  owner = current_user()",
            "ORDER BY priority ASC;",
        ].join("\n"),
        columns: ["feature", "status"],
        rows: [
            ["schema_explorer", "ready"],
            ["query_console", "ready"],
            ["ai_assistant", "ready"],
            ["vscode_sync", "ready"],
        ],
        okCol: 1,
        timing: "4 rows · 1.2 ms",
        footnote: "Synced across VS Code, web portal & MCP",
    },
    {
        id: "engines",
        tab: "engines.sql",
        badge: "85+ engines · TLS 1.3",
        sql: [
            "SELECT engine, protocol, ping",
            "FROM   connections.active",
            "WHERE  healthy = true",
            "LIMIT  4;",
        ].join("\n"),
        columns: ["engine", "protocol", "ping"],
        rows: [
            ["PostgreSQL 17", "TLS 1.3", "0.8 ms"],
            ["MySQL 8.4", "TLS 1.3", "1.1 ms"],
            ["MongoDB 8", "SRV", "1.4 ms"],
            ["Redis 7", "RESP3", "0.3 ms"],
        ],
        okCol: 2,
        timing: "4 rows · 0.9 ms",
        footnote: "Zero-config tunnels & encrypted credentials",
    },
    {
        id: "mcp",
        tab: "mcp_tools.sql",
        badge: "MCP Server · live",
        sql: [
            "SELECT tool, client, mode",
            "FROM   mcp.server_tools",
            "WHERE  enabled = true",
            "ORDER BY calls DESC;",
        ].join("\n"),
        columns: ["tool", "client", "mode"],
        rows: [
            ["execute_query", "Cursor", "ready"],
            ["get_schema", "Claude", "ready"],
            ["explain_query", "Copilot", "ready"],
            ["visualize_data", "VS Code", "ready"],
        ],
        okCol: 2,
        timing: "4 rows · 0.6 ms",
        footnote: "AI agents query with least-privilege leases",
    },
];

const ADMIN_SCENARIOS: SqlScenario[] = [
    {
        id: "permissions",
        tab: "permissions.sql",
        badge: "Admin · RBAC",
        sql: [
            "SELECT area, scope",
            "FROM   console.permissions",
            "WHERE  role = 'admin'",
            "ORDER BY area ASC;",
        ].join("\n"),
        columns: ["area", "scope"],
        rows: [
            ["access_policy", "sign-in, sign-ups, plans"],
            ["plan_catalog", "pricing, limits, features"],
            ["members", "roles, devices, sessions"],
            ["billing", "mrr, renewals, past due"],
        ],
        okCol: -1,
        timing: "4 rows · 0.7 ms",
        footnote: "Requires administrator role & 2FA when enabled",
    },
    {
        id: "audit",
        tab: "security_audit.sql",
        badge: "Audit Log · live",
        sql: [
            "SELECT event, policy, state",
            "FROM   audit.security_checks",
            "WHERE  enforced = true",
            "LIMIT  4;",
        ].join("\n"),
        columns: ["event", "policy", "state"],
        rows: [
            ["admin_mfa", "totp_verified", "ready"],
            ["token_lease", "ed25519_signed", "ready"],
            ["csrf_guard", "hmac_strict", "ready"],
            ["csp_headers", "nonce_locked", "ready"],
        ],
        okCol: 2,
        timing: "4 rows · 0.5 ms",
        footnote: "Every admin mutation is cryptographically logged",
    },
];

const SQL_KEYWORDS = new Set([
    "SELECT",
    "FROM",
    "WHERE",
    "ORDER",
    "BY",
    "ASC",
    "DESC",
    "LIMIT",
    "AND",
    "OR",
    "TRUE",
    "FALSE",
]);

function tokenizeSql(source: string): SqlToken[] {
    const tokens: SqlToken[] = [];
    const pattern =
        /('[^']*'?'?)|(\b[a-zA-Z_][a-zA-Z0-9_]*\b(?=\s*\())|(\b[a-zA-Z_][a-zA-Z0-9_]*\b)|(\b\d+(?:\.\d+)?\b)|([=(),.;])|(\s+|[^'a-zA-Z0-9_=(),.;\s]+)/g;

    let match: RegExpExecArray | null;
    let guard = 0;
    while ((match = pattern.exec(source)) !== null) {
        if (++guard > 1000) break;
        const text = match[0];
        if (!text) {
            pattern.lastIndex += 1;
            continue;
        }
        if (match[1]) {
            tokens.push({ text, kind: "str" });
        } else if (match[2]) {
            tokens.push({ text, kind: "fn" });
        } else if (match[3]) {
            const upper = text.toUpperCase();
            if (upper === "TRUE" || upper === "FALSE") {
                tokens.push({ text, kind: "num" });
            } else if (SQL_KEYWORDS.has(upper)) {
                tokens.push({ text, kind: "kw" });
            } else {
                tokens.push({ text, kind: "plain" });
            }
        } else if (match[4]) {
            tokens.push({ text, kind: "num" });
        } else if (match[5]) {
            tokens.push({ text, kind: "punc" });
        } else {
            tokens.push({ text, kind: "plain" });
        }
    }
    return tokens;
}

const ROW_DELAY_CLASSES = [
    "qdb-row-d0",
    "qdb-row-d1",
    "qdb-row-d2",
    "qdb-row-d3",
];

type Phase = "typing" | "running" | "done";

const subscribeReducedMotion = (cb: () => void) => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    mq.addEventListener("change", cb);
    return () => mq.removeEventListener("change", cb);
};
const getReducedMotionSnapshot = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const getReducedMotionServerSnapshot = () => false;

/**
 * Interactive SQL typing console for `/quickdb/login` and `/quickdb/admin/login`.
 * Uses zero inline `style` attributes so it satisfies the portal's strict CSP.
 */
export default function AuthSqlConsole({
    variant = "member",
}: {
    variant?: "member" | "admin";
}) {
    const scenarios = variant === "admin" ? ADMIN_SCENARIOS : MEMBER_SCENARIOS;
    const reducedMotion = useSyncExternalStore(
        subscribeReducedMotion,
        getReducedMotionSnapshot,
        getReducedMotionServerSnapshot,
    );

    // SSR renders the complete first scenario cleanly (no empty box, no hydration mismatch)
    const [activeIdx, setActiveIdx] = useState(0);
    const [typedCount, setTypedCount] = useState(scenarios[0].sql.length);
    const [phase, setPhase] = useState<Phase>("done");
    const [runKey, setRunKey] = useState(0);

    const scenario = scenarios[activeIdx] ?? scenarios[0];
    const effectiveTyped = reducedMotion ? scenario.sql.length : typedCount;
    const effectivePhase: Phase = reducedMotion ? "done" : phase;

    // Start live typing shortly after hydration unless reduced-motion is active
    useEffect(() => {
        if (reducedMotion) return undefined;
        const kickoff = setTimeout(() => {
            setTypedCount(0);
            setPhase("typing");
        }, 420);
        return () => clearTimeout(kickoff);
    }, [reducedMotion]);

    // Drive typing -> executing -> results -> auto-advance loop
    useEffect(() => {
        if (reducedMotion) return undefined;

        if (phase === "typing") {
            if (typedCount < scenario.sql.length) {
                const nextChar = scenario.sql[typedCount];
                const delay =
                    nextChar === "\n"
                        ? 85
                        : nextChar === " "
                          ? 14
                          : 26;
                const timer = setTimeout(() => {
                    setTypedCount(c => c + 1);
                }, delay);
                return () => clearTimeout(timer);
            }
            const execTimer = setTimeout(() => {
                setPhase("running");
            }, 140);
            return () => clearTimeout(execTimer);
        }

        if (phase === "running") {
            const doneTimer = setTimeout(() => {
                setRunKey(k => k + 1);
                setPhase("done");
            }, 300);
            return () => clearTimeout(doneTimer);
        }

        // Hold completed query & result rows, then cycle to next SQL scenario
        const holdTimer = setTimeout(() => {
            const next = (activeIdx + 1) % scenarios.length;
            setActiveIdx(next);
            setTypedCount(0);
            setPhase("typing");
        }, 4200);
        return () => clearTimeout(holdTimer);
    }, [activeIdx, phase, reducedMotion, scenario.sql, scenarios.length, typedCount]);

    const selectTab = (idx: number) => {
        setActiveIdx(idx);
        if (reducedMotion) {
            setTypedCount(scenarios[idx].sql.length);
            setPhase("done");
            setRunKey(k => k + 1);
            return;
        }
        setTypedCount(0);
        setPhase("typing");
    };

    const visibleSql = scenario.sql.slice(0, effectiveTyped);
    const tokens = tokenizeSql(visibleSql);
    const totalLines = scenario.sql.split("\n").length;

    return (
        <div className="qdb-console" aria-label="Interactive QuickDB SQL preview">
            <div className="qdb-console-chrome">
                <span className="qdb-console-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                </span>
                <div className="qdb-console-tabs" role="tablist" aria-label="Sample SQL queries">
                    {scenarios.map((s, idx) => (
                        <button
                            key={s.id}
                            type="button"
                            role="tab"
                            aria-selected={idx === activeIdx}
                            className={`qdb-console-tab${idx === activeIdx ? " is-active" : ""}`}
                            onClick={() => selectTab(idx)}
                        >
                            {s.tab}
                        </button>
                    ))}
                </div>
                <span className="qdb-console-badge">{scenario.badge}</span>
            </div>

            <div className="qdb-console-editor">
                <div className="qdb-console-gutter" aria-hidden="true">
                    {Array.from({ length: totalLines }, (_, n) => (
                        <span key={n}>{n + 1}</span>
                    ))}
                </div>
                <pre className="qdb-console-query">
                    <code>
                        {tokens.map((tok, i) =>
                            tok.kind === "plain" ? (
                                <Fragment key={i}>{tok.text}</Fragment>
                            ) : (
                                <span key={i} className={tok.kind}>
                                    {tok.text}
                                </span>
                            ),
                        )}
                        <span className="caret" aria-hidden="true" />
                    </code>
                </pre>
            </div>

            <div className="qdb-console-status">
                <span
                    className={`qdb-console-pill${
                        effectivePhase === "running"
                            ? " is-running"
                            : effectivePhase === "done"
                              ? " is-done"
                              : " is-typing"
                    }`}
                >
                    <span className="qdb-console-pill-dot" aria-hidden="true" />
                    {effectivePhase === "typing"
                        ? "Typing SQL…"
                        : effectivePhase === "running"
                          ? "Executing query…"
                          : scenario.timing}
                </span>
                <span className="qdb-console-hint">click tabs to run</span>
            </div>

            <div className="qdb-console-results">
                <table className="qdb-console-table">
                    <thead>
                        <tr>
                            {scenario.columns.map(c => (
                                <th key={c}>{c}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody key={`${scenario.id}-${runKey}`}>
                        {scenario.rows.map((row, rowIdx) => (
                            <tr
                                key={row[0]}
                                className={
                                    effectivePhase === "done"
                                        ? `qdb-row-in ${ROW_DELAY_CLASSES[rowIdx] ?? "qdb-row-d3"}`
                                        : "qdb-row-pending"
                                }
                            >
                                {row.map((cell, colIdx) => (
                                    <td
                                        key={`${colIdx}-${cell}`}
                                        className={
                                            colIdx === scenario.okCol
                                                ? "ok"
                                                : colIdx === 0
                                                  ? "qdb-col-key"
                                                  : undefined
                                        }
                                    >
                                        {cell}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="qdb-console-foot">{scenario.footnote}</div>
        </div>
    );
}
