"use client";

import {
    CSSProperties,
    FC,
    ReactNode,
    useEffect,
    useRef,
    useState,
} from "react";
import { TechGlyph } from "./TechChip";

/* ── Content ──────────────────────────────────────────────────────────
   Lines are kept to 38 characters so the editor never scrolls sideways
   on a 360px phone. The Python file is PEP 8 (two blank lines around
   top-level definitions) — the audience for this snippet will notice. */

const PY_SRC = `from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI()


class Engineer(BaseModel):
    name: str = "Nazmul Haque"
    role: str = "Full-Stack Engineer"
    stack: list[str] = [
        "Python", "FastAPI", "Django",
        "Next.js", "NestJS",
    ]
    open_to_work: bool = True


@app.get("/engineer")
async def engineer() -> Engineer:
    return Engineer()`;

const TS_SRC = `import { api } from "@/lib/api";
import Hero from "@/components/Hero";

type Engineer = {
  name: string;
  stack: string[];
  open_to_work: boolean;
};

export default async function Page() {
  const me = await api<Engineer>(
    "/engineer",
  );

  return <Hero {...me} />;
}`;

type TermKind = "cmd" | "out" | "ok" | "json";

interface CodeFile {
    id: string;
    name: string;
    icon: string;
    language: string;
    lang: "py" | "ts";
    src: string;
    terminal: { k: TermKind; t: string }[];
}

const FILES: CodeFile[] = [
    {
        id: "py",
        name: "main.py",
        icon: "Python",
        language: "Python",
        lang: "py",
        src: PY_SRC,
        terminal: [
            { k: "cmd", t: "uvicorn main:app --reload" },
            { k: "out", t: "INFO:     Application startup complete." },
            { k: "cmd", t: "curl -i localhost:8000/engineer" },
            { k: "ok", t: "HTTP/1.1 200 OK" },
            { k: "json", t: '{"name":"Nazmul Haque","open_to_work":true,…}' },
        ],
    },
    {
        id: "ts",
        name: "page.tsx",
        icon: "TypeScript",
        language: "TypeScript JSX",
        lang: "ts",
        src: TS_SRC,
        terminal: [
            { k: "cmd", t: "npm run build" },
            { k: "ok", t: "✓ Compiled successfully" },
            { k: "cmd", t: "npm start" },
            { k: "ok", t: "✓ Ready on http://localhost:3000" },
        ],
    },
];

/* ── Highlighter ──────────────────────────────────────────────────────
   Small on purpose: two fixed snippets don't need a grammar, just enough
   classification to read as an editor. */

type Kind = "kw" | "str" | "fn" | "ty" | "num" | "com" | "dec" | "pn" | "";
type Seg = { k: Kind; t: string };

const KEYWORDS = {
    py: new Set([
        "from",
        "import",
        "class",
        "def",
        "async",
        "await",
        "return",
        "if",
        "else",
        "for",
        "in",
        "as",
        "with",
    ]),
    ts: new Set([
        "import",
        "from",
        "export",
        "default",
        "async",
        "function",
        "const",
        "let",
        "return",
        "await",
        "type",
    ]),
};
const CONSTANTS = new Set(["True", "False", "None", "true", "false", "null"]);
const BUILTIN_TYPES = new Set([
    "str",
    "int",
    "bool",
    "list",
    "dict",
    "float",
    "string",
    "number",
    "boolean",
]);

const TOKEN =
    /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(@\w+)|(\b\d+\b)|([A-Za-z_]\w*)|(\s+)|([^\s\w"'@]+)/g;

const tokenizeLine = (line: string, lang: "py" | "ts"): Seg[] => {
    const segs: Seg[] = [];
    let m: RegExpExecArray | null;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(line))) {
        const [text, str, dec, num, word] = m;
        let k: Kind = "";
        if (str) k = "str";
        else if (dec) k = "dec";
        else if (num) k = "num";
        else if (word) {
            const next = line[TOKEN.lastIndex];
            if (KEYWORDS[lang].has(word)) k = "kw";
            else if (CONSTANTS.has(word)) k = "num";
            else if (BUILTIN_TYPES.has(word) || /^[A-Z]/.test(word)) k = "ty";
            else if (next === "(" || next === "<") k = "fn";
        } else if (!/^\s+$/.test(text)) k = "pn";
        segs.push({ k, t: text });
    }
    return segs;
};

const TOKENS = FILES.map(f =>
    f.src.split("\n").map(l => tokenizeLine(l, f.lang)),
);
const TOTALS = FILES.map(f => f.src.length);
const MAX_LINES = Math.max(...FILES.map(f => f.src.split("\n").length));
const MAX_TERM = Math.max(...FILES.map(f => f.terminal.length));

/** Characters typed per millisecond. ~470 chars lands in just under 3s. */
const SPEED = 0.17;
const TERM_STEP = 420;

/** Renders the first `upto` characters, and reports where the caret sits. */
const renderCode = (lines: Seg[][], upto: number) => {
    let left = upto;
    let caretLine = 0;
    let caretCol = 0;
    const rows: ReactNode[] = [];

    for (let i = 0; i < lines.length; i += 1) {
        if (left < 0) break;
        const spans: ReactNode[] = [];
        let col = 0;
        for (let j = 0; j < lines[i].length && left > 0; j += 1) {
            const { k, t } = lines[i][j];
            const part = t.slice(0, left);
            left -= part.length;
            col += part.length;
            spans.push(
                <span className={k ? `tok-${k}` : undefined} key={j}>
                    {part}
                </span>,
            );
        }
        caretLine = i;
        caretCol = col;
        rows.push(spans);
        left -= 1; // the newline
    }

    return { rows, caretLine, caretCol };
};

const CodeWindow: FC = () => {
    const [active, setActive] = useState(0);
    const [chars, setChars] = useState(0);
    const [termLines, setTermLines] = useState(0);
    const finished = useRef<boolean[]>(FILES.map(() => false));
    const firstRun = useRef(true);

    useEffect(() => {
        const file = FILES[active];
        const total = TOTALS[active];
        const timers: number[] = [];
        let raf = 0;

        const reduce = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;

        if (reduce || finished.current[active]) {
            timers.push(
                window.setTimeout(() => {
                    setChars(total);
                    setTermLines(file.terminal.length);
                }, 0),
            );
            finished.current[active] = true;
            return () => timers.forEach(clearTimeout);
        }

        const runTerminal = () => {
            file.terminal.forEach((_, i) => {
                timers.push(
                    window.setTimeout(
                        () => setTermLines(i + 1),
                        TERM_STEP * (i + 1),
                    ),
                );
            });
            timers.push(
                window.setTimeout(() => {
                    finished.current[active] = true;
                }, TERM_STEP * file.terminal.length),
            );
        };

        let start = 0;
        const step = (now: number) => {
            if (!start) start = now;
            const n = Math.min(total, Math.floor((now - start) * SPEED));
            setChars(n);
            if (n < total) raf = requestAnimationFrame(step);
            else runTerminal();
        };

        // The first run waits for the hero entrance to bring the window in.
        const delay = firstRun.current ? 1100 : 120;
        firstRun.current = false;
        timers.push(
            window.setTimeout(() => {
                raf = requestAnimationFrame(step);
            }, delay),
        );

        return () => {
            cancelAnimationFrame(raf);
            timers.forEach(clearTimeout);
        };
    }, [active]);

    const select = (i: number) => {
        if (i === active) return;
        if (!finished.current[i]) {
            setChars(0);
            setTermLines(0);
        }
        setActive(i);
    };

    const file = FILES[active];
    const typing = chars < TOTALS[active];
    const { rows, caretLine, caretCol } = renderCode(TOKENS[active], chars);

    return (
        <figure
            aria-label="Example code: a FastAPI endpoint and the Next.js page that calls it"
            className="code-window"
        >
            <div className="code-titlebar">
                <span aria-hidden className="code-dots">
                    <i />
                    <i />
                    <i />
                </span>
                <div
                    aria-label="Example files"
                    className="code-tabs"
                    role="tablist"
                >
                    {FILES.map((f, i) => (
                        <button
                            aria-controls="code-panel"
                            aria-selected={i === active}
                            className="code-tab"
                            id={`code-tab-${f.id}`}
                            key={f.id}
                            onClick={() => select(i)}
                            role="tab"
                            tabIndex={i === active ? 0 : -1}
                            type="button"
                            onKeyDown={e => {
                                if (
                                    e.key !== "ArrowRight" &&
                                    e.key !== "ArrowLeft"
                                )
                                    return;
                                const next =
                                    (i +
                                        (e.key === "ArrowRight" ? 1 : -1) +
                                        FILES.length) %
                                    FILES.length;
                                select(next);
                                document
                                    .getElementById(
                                        `code-tab-${FILES[next].id}`,
                                    )
                                    ?.focus();
                            }}
                        >
                            <TechGlyph
                                className="code-tab-icon"
                                name={f.icon}
                            />
                            {f.name}
                        </button>
                    ))}
                </div>
            </div>

            <div
                aria-labelledby={`code-tab-${file.id}`}
                className="code-panel"
                id="code-panel"
                role="tabpanel"
            >
                {/* What a screen reader gets: the whole file and its output, once. */}
                <pre className="sr-only">
                    {file.src}
                    {"\n\n"}
                    {file.terminal
                        .map(l => (l.k === "cmd" ? `$ ${l.t}` : l.t))
                        .join("\n")}
                </pre>

                <pre
                    aria-hidden
                    className="code-body"
                    style={{ "--lines": MAX_LINES } as CSSProperties}
                >
                    <code>
                        {rows.map((spans, i) => (
                            <span
                                className={`code-line${i === caretLine ? " is-active" : ""}`}
                                key={i}
                            >
                                <span className="code-ln">{i + 1}</span>
                                <span className="code-text">
                                    {spans}
                                    {i === caretLine && (
                                        <span
                                            className={`code-caret${typing ? " is-typing" : ""}`}
                                        />
                                    )}
                                </span>
                            </span>
                        ))}
                    </code>
                </pre>

                <div
                    aria-hidden
                    className="code-terminal"
                    style={{ "--term-lines": MAX_TERM } as CSSProperties}
                >
                    <p className="code-terminal-head">
                        <span>Terminal</span>
                        <span>
                            {file.lang === "py" ? "zsh — api" : "zsh — web"}
                        </span>
                    </p>
                    {file.terminal.slice(0, termLines).map(l => (
                        <p className={`term-line term-${l.k}`} key={l.t}>
                            {l.t}
                        </p>
                    ))}
                </div>
            </div>

            <div aria-hidden className="code-status">
                <span className="code-status-branch">
                    <svg
                        fill="none"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                    >
                        <circle cx="6" cy="6" r="2.5" />
                        <circle cx="6" cy="18" r="2.5" />
                        <circle cx="18" cy="8" r="2.5" />
                        <path d="M6 8.5v7M18 10.5c0 4-6 3-10.5 6" />
                    </svg>
                    main
                </span>
                <span className="code-status-pos">
                    <span>
                        Ln {caretLine + 1}, Col {caretCol + 1}
                    </span>
                    <span>{file.language}</span>
                </span>
            </div>
        </figure>
    );
};

export default CodeWindow;
