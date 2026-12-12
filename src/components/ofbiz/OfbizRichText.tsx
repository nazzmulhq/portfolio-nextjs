import Link from "next/link";
import type { ReactNode } from "react";

const TABLE_DOT_COL = /^([a-z][a-z0-9_]*)\.([a-z][a-z0-9_]*)$/;

export default function OfbizRichText({
    text,
    tableToDomain,
}: {
    text: string;
    tableToDomain?: Record<string, string>;
}) {
    if (!text) return null;

    // Normalize Markdown <br> tags to explicit line break markers
    const segments = text.split(/(<br\s*\/?>)/gi);
    const out: ReactNode[] = [];
    let keyIdx = 0;

    for (const seg of segments) {
        if (/^<br\s*\/?>$/i.test(seg)) {
            out.push(<br key={`br-${keyIdx++}`} />);
            continue;
        }

        // Tokenize **bold** and `code` spans cleanly
        const tokens = seg.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
        for (const tok of tokens) {
            if (!tok) continue;
            if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
                const inner = tok.slice(2, -2);
                out.push(
                    <strong key={`b-${keyIdx++}`} className="font-semibold text-fg">
                        {inner}
                    </strong>,
                );
            } else if (
                tok.startsWith("`") &&
                tok.endsWith("`") &&
                tok.length > 2
            ) {
                const code = tok.slice(1, -1);
                const exactDom = tableToDomain?.[code];
                if (exactDom) {
                    out.push(
                        <Link
                            key={`lnk-${keyIdx++}`}
                            href={`/ofbiz/${exactDom}/${code}`}
                            className="ofb-inline-link"
                        >
                            {code}
                        </Link>,
                    );
                } else {
                    const dotMatch = TABLE_DOT_COL.exec(code);
                    const dotDom = dotMatch
                        ? tableToDomain?.[dotMatch[1]]
                        : undefined;
                    if (dotMatch && dotDom) {
                        out.push(
                            <Link
                                key={`dlk-${keyIdx++}`}
                                href={`/ofbiz/${dotDom}/${dotMatch[1]}`}
                                className="ofb-inline-link"
                            >
                                {code}
                            </Link>,
                        );
                    } else {
                        out.push(
                            <code
                                key={`c-${keyIdx++}`}
                                className="ofb-inline-code"
                            >
                                {code}
                            </code>,
                        );
                    }
                }
            } else {
                out.push(tok);
            }
        }
    }

    return <>{out}</>;
}
