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
   Real skills, experience, education, and work history rendered in coding
   syntax inside the Hero IDE pane. Compact line widths avoid scrolling. */

const SKILLS_SRC = `// Python back end, TypeScript UI & DevOps infra
export const skills = {
  languages: [
    "Python", "TypeScript", "JavaScript",
    "SQL", "Go (beginner)",
  ],
  pythonBackend: {
    fastapi: "Async REST APIs & typed models",
    django: "DRF for ERP & admin domains",
    pydantic: "Validation at service boundaries",
    sqlalchemy: "ORM over PostgreSQL & MySQL",
    celery: "Redis jobs & pytest CI suites",
  },
  frontend: [
    "Next.js", "React.js", "Redux Toolkit",
    "TailwindCSS", "Ant Design",
  ],
  backend: [
    "Nest.js", "Node.js", "REST APIs",
    "Microservices",
  ],
  data: ["PostgreSQL", "MySQL", "MongoDB", "Redis"],
  devops: [
    "Docker", "Kubernetes", "GitHub Actions",
    "CI/CD", "Linux",
  ],
};`;

const EXPERIENCE_SRC = `// 4 roles · 4 Dhaka companies · Jul 2021 - Present
const roles = [
  {
    company: "SSL Wireless Ltd., Dhaka",
    role: "Senior Software Specialist · Oct 2023+",
    work: "Zcommerz (36+ gateways), ERP & SSL LMS",
    stack: ["Next.js 16", "NestJS", "Docker", "K8s"],
  },
  {
    company: "APSIS Solutions Ltd., Dhaka",
    role: "Software Engineer · Nov 2022 - Oct 2023",
    work: "e-Tender & Banking ERP (deadlock-free)",
    stack: ["Next.js", "NestJS", "PostgreSQL", "Redis"],
  },
  {
    company: "mPower Social Enterprises Ltd.",
    role: "Software Engineer · Nov 2021 - Nov 2022",
    work: "AI Cattle Biometrics & Agri-Tech suite",
    stack: ["Python", "FastAPI", "Django", "React.js"],
  },
  {
    company: "ROTech Ltd., Dhaka (Internship)",
    role: "Associate Engineer · Jul 2021 - Nov 2021",
    work: "ERP Raw Material, MRP, BOM & PO flows",
    stack: ["Python", "Django", "PostgreSQL", "Git"],
  },
];
export default () => <Timeline roles={roles} />;`;

const EDUCATION_SRC = `# 10 yrs CS & computer engineering foundation
education = [
    {
        "code": "B.Sc. in CSE",
        "degree": "Bachelor of Science in CS & Eng.",
        "school": "Daffodil International University",
        "years": "2016 - 2020",
    },
    {
        "code": "Diploma",
        "degree": "Diploma in Computer Engineering",
        "school": "Meherpur College of Eng. & Tech.",
        "years": "2012 - 2016",
    },
    {
        "code": "SSC",
        "degree": "Secondary School Certificate",
        "school": "Kobi Nazrul Shikkha Manzil",
        "years": "2010 - 2012",
    },
]
languages = {
    "Bengali": "Native",
    "English": "Conversational",
}
location = "Dhaka, Bangladesh"`;

const WORK_SRC = `{
  "projects": [
    {
      "name": "QuickDB — VS Code Extension",
      "info": "DataGrip-style DB explorer, ERD & MCP",
      "db": ["SQLite", "MySQL", "PG", "Mongo", "Redis"],
      "url": "/quickdb"
    },
    {
      "name": "Zcommerz — E-Commerce SaaS",
      "info": "Multi-tenant stores & 36+ pay gateways",
      "stack": ["Next.js", "NestJS", "PostgreSQL"],
      "url": "https://zcommerz.com"
    },
    {
      "name": "SSL Wireless LMS",
      "info": "Course builder, quizzes & certificates",
      "stack": ["Next.js", "NestJS"],
      "url": "https://lms.sslwireless.com"
    },
    {
      "name": "quick-cicd — OSS CLI",
      "info": "Auto Dockerfiles & CI/CD workflows",
      "stack": ["Node.js", "TypeScript", "Docker"],
      "url": "/quick-cicd"
    }
  ]
}`;

type TermKind = "cmd" | "out" | "ok" | "json";
type CodeLang = "py" | "ts" | "json";

interface CodeFile {
    id: string;
    name: string;
    icon: string;
    language: string;
    lang: CodeLang;
    shellLabel: string;
    src: string;
    terminal: { k: TermKind; t: string }[];
}

const FILES: CodeFile[] = [
    {
        id: "skills",
        name: "skills.ts",
        icon: "TypeScript",
        language: "TypeScript",
        lang: "ts",
        shellLabel: "zsh — stack",
        src: SKILLS_SRC,
        terminal: [
            { k: "cmd", t: "npx tsx skills.ts --verify" },
            { k: "ok", t: "✓ Languages: Python, TypeScript, JS, SQL, Go" },
            { k: "json", t: "✓ APIs: FastAPI, Django, NestJS · DB: PG/MySQL/Redis" },
            { k: "out", t: "UI & Infra: Next.js, Docker, Kubernetes, CI/CD" },
        ],
    },
    {
        id: "experience",
        name: "experience.tsx",
        icon: "React.js",
        language: "TypeScript JSX",
        lang: "ts",
        shellLabel: "zsh — career",
        src: EXPERIENCE_SRC,
        terminal: [
            { k: "cmd", t: "npx tsx experience.tsx --summary" },
            { k: "ok", t: "✓ 4 roles across 4 companies · 4+ yrs shipped" },
            { k: "json", t: "✓ Current: Sr. Software Specialist @ SSL Wireless" },
            { k: "out", t: "Domains: Multi-tenant SaaS, ERP, FinTech, Agri-AI" },
        ],
    },
    {
        id: "education",
        name: "education.py",
        icon: "Python",
        language: "Python",
        lang: "py",
        shellLabel: "zsh — edu",
        src: EDUCATION_SRC,
        terminal: [
            { k: "cmd", t: "python3 education.py --transcript" },
            { k: "ok", t: "✓ 3 degrees · Diploma (4yr) + B.Sc. CSE (4yr)" },
            { k: "json", t: "✓ Daffodil Intl. University · Meherpur College" },
            { k: "out", t: "Languages: Bengali (Native), English · Dhaka" },
        ],
    },
    {
        id: "work",
        name: "work.json",
        icon: "JSON",
        language: "JSON",
        lang: "json",
        shellLabel: "zsh — works",
        src: WORK_SRC,
        terminal: [
            { k: "cmd", t: "curl -s localhost:3000/api/works | jq" },
            { k: "ok", t: "✓ 4 flagship products & OSS dev tools shipped" },
            { k: "json", t: "✓ Payments: 36+ gateways · QuickDB: 5 DB engines" },
            { k: "out", t: "Live: /quickdb, /quick-cicd, zcommerz.com, lms" },
        ],
    },
];

/* ── Highlighter ──────────────────────────────────────────────────────
   Lightweight single-pass tokenizer for TypeScript, Python, and JSON. */

type Kind = "kw" | "str" | "fn" | "ty" | "num" | "com" | "dec" | "pn" | "";
type Seg = { k: Kind; t: string };

const KEYWORDS: Record<CodeLang, Set<string>> = {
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
    json: new Set(),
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
    /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\/\/[^\n]*|#[^\n]*)|(@\w+)|(\b\d+\b)|([A-Za-z_]\w*)|(\s+)|([^\s\w"'@#]+)/g;

const tokenizeLine = (line: string, lang: CodeLang): Seg[] => {
    const segs: Seg[] = [];
    let m: RegExpExecArray | null;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(line))) {
        const [text, str, com, dec, num, word] = m;
        let k: Kind = "";
        if (str) {
            const rest = line.slice(TOKEN.lastIndex).trimStart();
            k = (lang === "json" || lang === "py") && rest.startsWith(":") ? "ty" : "str";
        } else if (
            com &&
            ((lang === "ts" && com.startsWith("//")) ||
                (lang === "py" && com.startsWith("#")))
        ) {
            k = "com";
        } else if (com) {
            k = "pn";
        } else if (dec) {
            k = "dec";
        } else if (num) {
            k = "num";
        } else if (word) {
            const next = line[TOKEN.lastIndex];
            if (KEYWORDS[lang].has(word)) k = "kw";
            else if (CONSTANTS.has(word)) k = "num";
            else if (BUILTIN_TYPES.has(word) || /^[A-Z]/.test(word)) k = "ty";
            else if (next === "(" || next === "<") k = "fn";
        } else if (!/^\s+$/.test(text)) {
            k = "pn";
        }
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

/** Characters typed per millisecond. Keeps detailed tabs under ~2.3s. */
const SPEED = 0.42;
const TERM_STEP = 280;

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

const TabIcon: FC<{ name: string }> = ({ name }) => {
    if (name === "JSON") {
        return (
            <svg
                aria-hidden
                className="code-tab-icon"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                viewBox="0 0 24 24"
            >
                <path d="M8 4c-2 0-2 2-2 4v2c0 1.2-.8 2-2 2 1.2 0 2 .8 2 2v2c0 2 0 4 2 4" />
                <path d="M16 4c2 0 2 2 2 4v2c0 1.2.8 2 2 2-1.2 0-2 .8-2 2v2c0 2 0 4-2 4" />
            </svg>
        );
    }
    return <TechGlyph className="code-tab-icon" name={name} />;
};

const CodeWindow: FC<{ embedded?: boolean }> = ({ embedded = false }) => {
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

        // Wait briefly for the hero entrance to settle on initial load.
        const delay = firstRun.current ? 850 : 120;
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
            aria-label="Interactive code tabs showing Nazmul Haque skills, experience, education, and work history"
            className={
                embedded ? "code-window code-window--embedded" : "code-window"
            }
        >
            <div className="code-titlebar">
                {!embedded && (
                    <span aria-hidden className="code-dots">
                        <i />
                        <i />
                        <i />
                    </span>
                )}
                <div
                    aria-label="Profile sections in code"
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
                            <TabIcon name={f.icon} />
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
                        <span>{file.shellLabel}</span>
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
