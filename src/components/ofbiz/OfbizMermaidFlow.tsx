import Link from "next/link";

interface FlowEdge {
    fromId: string;
    fromLabel: string;
    edgeLabel?: string;
    toId: string;
    toLabel: string;
}

interface SequenceStep {
    kind: "msg" | "note";
    from?: string;
    to?: string;
    text: string;
}

function extractNode(raw: string): { id: string; label: string } {
    const m = raw.trim().match(/^([A-Za-z0-9_]+)\s*(?:\["([^"]+)"\])?$/);
    if (!m) return { id: raw.trim(), label: raw.trim() };
    return { id: m[1], label: m[2] ?? m[1] };
}

function TableAwareLabel({
    label,
    tableToDomain,
}: {
    label: string;
    tableToDomain: Record<string, string>;
}) {
    const tokens = label.match(/[a-z][a-z0-9_]{2,}/g) ?? [];
    const tableHit = tokens.find(tok => Boolean(tableToDomain[tok]));
    if (!tableHit) {
        return <span className="font-mono text-xs font-semibold text-fg">{label}</span>;
    }
    const dom = tableToDomain[tableHit];
    return (
        <Link
            href={`/ofbiz/${dom}/${tableHit}`}
            className="font-mono text-xs font-semibold text-accent hover:underline"
        >
            {label}
        </Link>
    );
}

export default function OfbizMermaidFlow({
    mermaid,
    tableToDomain,
}: {
    mermaid: string;
    tableToDomain: Record<string, string>;
}) {
    if (!mermaid) return null;

    const lines = mermaid
        .split("\n")
        .map(l => l.trim())
        .filter(Boolean);
    const isSequence = lines[0]?.startsWith("sequenceDiagram");

    if (isSequence) {
        const participants: { alias: string; name: string }[] = [];
        const steps: SequenceStep[] = [];
        for (const l of lines.slice(1)) {
            const pm = l.match(/^participant\s+([A-Za-z0-9_]+)\s+as\s+(.+)$/);
            if (pm) {
                participants.push({ alias: pm[1], name: pm[2].trim() });
                continue;
            }
            const nm = l.match(/^Note\s+over\s+([^:]+):\s*(.+)$/);
            if (nm) {
                steps.push({ kind: "note", text: `${nm[1].trim()}: ${nm[2].trim()}` });
                continue;
            }
            const mm = l.match(/^([A-Za-z0-9_]+)-+>>([A-Za-z0-9_]+):\s*(.+)$/);
            if (mm) {
                steps.push({
                    kind: "msg",
                    from: mm[1],
                    to: mm[2],
                    text: mm[3].trim(),
                });
            }
        }

        const aliasMap = Object.fromEntries(
            participants.map(p => [p.alias, p.name]),
        );

        return (
            <div className="ofb-card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-fg">
                        ভিজ্যুয়াল সিকোয়েন্স ডায়াগ্রাম (Inventory State Sequence)
                    </h2>
                    <span className="ofb-chip ofb-chip--accent">
                        Dual-Ledger QOH / ATP Flow
                    </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                    {participants.map(p => (
                        <span key={p.alias} className="ofb-chip">
                            <strong className="text-fg">{p.alias}:</strong>{" "}
                            <TableAwareLabel
                                label={p.name}
                                tableToDomain={tableToDomain}
                            />
                        </span>
                    ))}
                </div>

                <ol className="space-y-2">
                    {steps.map((st, idx) =>
                        st.kind === "note" ? (
                            <li
                                key={`note-${idx}`}
                                className="rounded-lg border border-[color-mix(in_srgb,var(--accent)_40%,var(--line))] bg-[color-mix(in_srgb,var(--accent)_10%,var(--surface))] px-3 py-2 font-mono text-xs text-fg"
                            >
                                ↳ State Snapshot: {st.text}
                            </li>
                        ) : (
                            <li
                                key={`msg-${idx}`}
                                className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-[color-mix(in_srgb,var(--surface-2)_60%,transparent)] px-3 py-2 text-xs"
                            >
                                <span className="ofb-chip">
                                    {aliasMap[st.from ?? ""] ?? st.from}
                                </span>
                                <span className="font-mono text-accent">→</span>
                                <span className="ofb-chip">
                                    {aliasMap[st.to ?? ""] ?? st.to}
                                </span>
                                <span className="font-medium text-fg">
                                    {st.text}
                                </span>
                            </li>
                        ),
                    )}
                </ol>

                <details>
                    <summary className="cursor-pointer font-mono text-xs text-muted hover:text-accent">
                        Raw Mermaid সোর্স দেখুন
                    </summary>
                    <pre className="ofb-code-block mt-2">{mermaid}</pre>
                </details>
            </div>
        );
    }

    // Flowchart parser (supports both `A["x"] -->|"rel"| B["y"]` and `A --> B`)
    const nodeLabels: Record<string, string> = {};
    const edges: FlowEdge[] = [];

    for (const l of lines.slice(1)) {
        const edgeMatch = l.match(
            /^(.+?)\s*--+(?:\|"([^"]+)"\|)?\s*>\s*(.+)$/,
        );
        if (!edgeMatch) continue;
        const left = extractNode(edgeMatch[1]);
        const right = extractNode(edgeMatch[3]);
        if (left.label !== left.id || !nodeLabels[left.id]) {
            nodeLabels[left.id] = left.label;
        }
        if (right.label !== right.id || !nodeLabels[right.id]) {
            nodeLabels[right.id] = right.label;
        }
        edges.push({
            fromId: left.id,
            fromLabel: nodeLabels[left.id],
            edgeLabel: edgeMatch[2]?.trim(),
            toId: right.id,
            toLabel: nodeLabels[right.id],
        });
    }

    return (
        <div className="ofb-card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-fg">
                    ডোমেন ডেটা ও রিলেশনশিপ ডায়াগ্রাম (Interactive Entity Graph)
                </h2>
                <span className="ofb-chip ofb-chip--accent">
                    {edges.length} টি সংযোগ
                </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
                {edges.map((e, idx) => (
                    <div
                        key={`${e.fromId}-${e.toId}-${idx}`}
                        className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-[color-mix(in_srgb,var(--surface-2)_60%,transparent)] px-3 py-2.5"
                    >
                        <div className="rounded-md border border-line bg-[var(--surface)] px-2 py-1">
                            <TableAwareLabel
                                label={nodeLabels[e.fromId] ?? e.fromLabel}
                                tableToDomain={tableToDomain}
                            />
                        </div>

                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-accent">
                            →
                            {e.edgeLabel && (
                                <span className="rounded bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] px-1.5 py-0.5 text-[10px]">
                                    {e.edgeLabel}
                                </span>
                            )}
                            →
                        </span>

                        <div className="rounded-md border border-line bg-[var(--surface)] px-2 py-1">
                            <TableAwareLabel
                                label={nodeLabels[e.toId] ?? e.toLabel}
                                tableToDomain={tableToDomain}
                            />
                        </div>
                    </div>
                ))}
            </div>

            <details>
                <summary className="cursor-pointer font-mono text-xs text-muted hover:text-accent">
                    Raw Mermaid সোর্স দেখুন
                </summary>
                <pre className="ofb-code-block mt-2">{mermaid}</pre>
            </details>
        </div>
    );
}
