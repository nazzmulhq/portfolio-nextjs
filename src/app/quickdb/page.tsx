import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import DocThemeToggle from "@src/components/DocThemeToggle";
import {
    CHAPTERS,
    COMMAND_GROUPS,
    DB_CATEGORIES,
    DB_COUNT,
    DESKTOP_POINTS,
    FEATURES,
    HIGHLIGHTS,
    LINKS,
    MCP_CLIENTS,
    PRODUCT_FACTS,
    QUICK_START,
    SECURITY_POINTS,
    SETTINGS,
    SHORTCUTS,
    SHOWCASE,
    TROUBLESHOOTING,
} from "@src/components/quickdb-doc/content";
import "./quickdb-doc.css";

const TITLE = "QuickDB: database client for VS Code and desktop, with a built-in AI MCP server";
const DESCRIPTION = `One client for ${DB_COUNT} databases in VS Code or a desktop app: IDE-grade query console, visual query builder, 255 chart styles, live dashboards, and an MCP server that gives 10 AI clients 32 tools.`;

export const metadata: Metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: "/quickdb" },
    openGraph: {
        title: TITLE,
        description: DESCRIPTION,
        url: "/quickdb",
        type: "website",
        images: [{ url: "/images/quickdb.png", width: 799, height: 360, alt: "QuickDB" }],
    },
    twitter: {
        card: "summary_large_image",
        title: TITLE,
        description: DESCRIPTION,
        images: ["/images/quickdb.png"],
    },
};

// Fully prerendered: no request data, so it is served from the static cache.
export const dynamic = "force-static";

function Svg({ d }: { d: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d={d} />
        </svg>
    );
}

function Section({
    id,
    title,
    intro,
    children,
}: {
    id: string;
    title: string;
    intro?: ReactNode;
    children: ReactNode;
}) {
    return (
        <section id={id} className="qdoc-section" aria-labelledby={`${id}-title`}>
            <header>
                <h2 id={`${id}-title`} className="qdoc-h2">
                    {title}
                </h2>
                {intro && <p className="qdoc-intro">{intro}</p>}
            </header>
            {children}
        </section>
    );
}

const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "QuickDB",
    url: "https://nazzmulhaque.vercel.app/quickdb",
    image: "https://nazzmulhaque.vercel.app/images/quickdb.png",
    operatingSystem: "Windows, macOS, Linux",
    applicationCategory: "DeveloperApplication",
    downloadUrl: LINKS.marketplace,
    description: DESCRIPTION,
    featureList: HIGHLIGHTS.map(h => h.title),
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    author: { "@type": "Person", name: "Nazmul Haque", url: "https://nazzmulhaque.vercel.app" },
};

export default function QuickDbDocPage() {
    return (
        <div className="qdoc">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
            />
            <div aria-hidden className="aurora">
                <div className="aurora-grid" />
            </div>
            <DocThemeToggle />

            <div className="qdoc-wrap">
                <div className="qdoc-topbar">
                    <Link href="/quickdb" className="qdoc-brand" aria-label="QuickDB documentation home">
                        <Image src="/images/quickdb-portal/quickdb-mark.webp" alt="" width={28} height={28} priority />
                        QuickDB
                    </Link>
                    <nav className="qdoc-toplinks" aria-label="Site">
                        <Link href="/quickdb/docs">User guide</Link>
                        <Link href="/">Portfolio</Link>
                        <Link href="/quickdb/login" prefetch={false}>
                            Sign in
                        </Link>
                    </nav>
                </div>

                <header className="qdoc-hero">
                    <div>
                        <h1 className="qdoc-title">One client for every database you touch.</h1>
                        <p className="qdoc-lede">
                            QuickDB is a database client for <strong>VS Code</strong> and a standalone{" "}
                            <strong>desktop app</strong>. Query, browse, chart and compare {DB_COUNT} engines from one
                            place, and let AI agents work with your data through its built-in MCP server.
                        </p>
                        <div className="qdoc-ctas">
                            <a href={LINKS.vscodeInstall} className="btn-accent">
                                Install in VS Code
                            </a>
                            <Link href="/quickdb/docs" className="btn-ghost">
                                User guide
                            </Link>
                            <a href={LINKS.marketplace} className="btn-ghost" target="_blank" rel="noopener noreferrer">
                                Marketplace
                            </a>
                            <a href={LINKS.openVsx} className="btn-ghost" target="_blank" rel="noopener noreferrer">
                                Open VSX
                            </a>
                        </div>
                        <p className="qdoc-subcta">
                            Already using it? <Link href="/quickdb/login" prefetch={false}>Sign in to your account</Link>{" "}
                            to manage devices, settings and usage.
                        </p>
                    </div>

                    <div className="qdoc-spec" role="group" aria-label="QuickDB at a glance">
                        <div className="qdoc-spec-head" aria-hidden="true">
                            <span>
                                <b>DESCRIBE</b> quickdb;
                            </span>
                            <span>4 rows</span>
                        </div>
                        <dl>
                            {PRODUCT_FACTS.map(fact => (
                                <div key={fact.key} className="qdoc-spec-row">
                                    <dt>{fact.key}</dt>
                                    <dd className="qdoc-spec-value">{fact.value}</dd>
                                    <dd className="qdoc-spec-note">{fact.note}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </header>

                <div className="qdoc-body">
                    <nav className="qdoc-toc" aria-label="On this page">
                        <span className="qdoc-toc-title">On this page</span>
                        <ol>
                            {CHAPTERS.map(c => (
                                <li key={c.id}>
                                    <a href={`#${c.id}`}>{c.label}</a>
                                </li>
                            ))}
                        </ol>
                    </nav>

                    <main className="qdoc-main">
                        <Section
                            id="overview"
                            title="What QuickDB does"
                            intro="It turns your editor, or a dedicated desktop window, into a full database workbench. The extension and the desktop app share one codebase, so every feature below works in both."
                        >
                            <ul className="qdoc-ruled">
                                {HIGHLIGHTS.map(h => (
                                    <li key={h.title}>
                                        <h3 className="qdoc-h3">{h.title}</h3>
                                        <p className="qdoc-text">{h.body}</p>
                                    </li>
                                ))}
                            </ul>
                        </Section>

                        <Section id="install" title="Install">
                            <div className="qdoc-cols">
                                <div>
                                    <h3 className="qdoc-h3">VS Code extension</h3>
                                    <ol className="qdoc-steps qdoc-steps-compact">
                                        <li>
                                            Open the Extensions view with <kbd>Ctrl/Cmd+Shift+X</kbd>.
                                        </li>
                                        <li>Search for “QuickDB” and select Install.</li>
                                        <li>Click the QuickDB icon in the Activity Bar.</li>
                                    </ol>
                                    <p className="qdoc-text">
                                        Prefer Open VSX (VSCodium, Cursor, Windsurf)?{" "}
                                        <a href={LINKS.openVsx} target="_blank" rel="noopener noreferrer">
                                            Install from Open VSX
                                        </a>
                                        .
                                    </p>
                                </div>
                                <div>
                                    <h3 className="qdoc-h3">Desktop app</h3>
                                    <p className="qdoc-text">
                                        Download the installer for your system: <code>.exe</code> for Windows,{" "}
                                        <code>.dmg</code> for macOS, or <code>.AppImage</code> / <code>.deb</code> for
                                        Linux. It includes everything in the extension, in its own window.
                                    </p>
                                </div>
                            </div>
                        </Section>

                        <Section id="quick-start" title="Quick start" intro="From install to your first query in five steps.">
                            <ol className="qdoc-steps">
                                {QUICK_START.map(step => (
                                    <li key={step.title}>
                                        <div>
                                            <h3 className="qdoc-h3">{step.title}</h3>
                                            <p className="qdoc-text">{step.body}</p>
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        </Section>

                        <Section
                            id="databases"
                            title={`${DB_COUNT} supported databases`}
                            intro={`Relational, analytical, document, key-value, graph, vector, streaming, files and SaaS, in ${DB_CATEGORIES.length} families. Every engine supports “Test connection”.`}
                        >
                            <div className="qdoc-families">
                                {DB_CATEGORIES.map(cat => (
                                    <div key={cat.label} className="qdoc-family">
                                        <div className="qdoc-family-name">
                                            <Svg d={cat.icon} />
                                            {cat.label} <span>{cat.items.length}</span>
                                        </div>
                                        <div className="qdoc-chips">
                                            {cat.items.map(db => (
                                                <span key={db} className="chip">
                                                    {db}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Section>

                        <Section
                            id="features"
                            title="Feature walkthroughs"
                            intro={`${FEATURES.length} step-by-step guides. Open one to see exactly where to click.`}
                        >
                            <div className="qdoc-accordion">
                                {FEATURES.map(f => (
                                    <details key={f.title}>
                                        <summary>
                                            <Svg d={f.icon} />
                                            {f.title}
                                        </summary>
                                        <div className="qdoc-accordion-body">
                                            <ol className="qdoc-steps qdoc-steps-compact">
                                                {f.steps.map(step => (
                                                    <li key={step}>{step}</li>
                                                ))}
                                            </ol>
                                            {f.note && <p className="qdoc-note">{f.note}</p>}
                                        </div>
                                    </details>
                                ))}
                            </div>
                        </Section>

                        <Section id="in-action" title="See it in action">
                            <div className="qdoc-gallery">
                                {SHOWCASE.map(item => (
                                    <figure key={item.gif} className="qdoc-figure">
                                        <Image
                                            src={item.gif}
                                            alt={item.title}
                                            width={item.width}
                                            height={item.height}
                                            loading="lazy"
                                            unoptimized
                                            sizes="(max-width: 1000px) 100vw, 56rem"
                                        />
                                        <figcaption>
                                            <strong>{item.title}</strong>
                                            <span>{item.body}</span>
                                        </figcaption>
                                    </figure>
                                ))}
                            </div>
                        </Section>

                        <Section
                            id="ai-mcp"
                            title="AI assistants and MCP"
                            intro="Use AI inside QuickDB, or let your own AI tools reach your databases through QuickDB's MCP server."
                        >
                            <div className="qdoc-cols">
                                <div>
                                    <h3 className="qdoc-h3">Inside QuickDB</h3>
                                    <p className="qdoc-text">
                                        Natural language to SQL, explain, optimize and fix, a schema-aware chat, index
                                        advice and data-quality reports. Choose your editor&apos;s built-in model (no
                                        key needed), a local Ollama model, or a cloud provider in “QuickDB: AI
                                        Settings”.
                                    </p>
                                </div>
                                <div>
                                    <h3 className="qdoc-h3">For your AI agents</h3>
                                    <p className="qdoc-text">
                                        Run “QuickDB: Auto-Configure MCP for Detected Clients”, tick the connections
                                        each client may see, and QuickDB writes the config for you. Tools that change
                                        data wait for your approval.
                                    </p>
                                    <div className="qdoc-chips">
                                        {MCP_CLIENTS.map(c => (
                                            <span key={c} className="chip">
                                                {c}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </Section>

                        <Section id="account" title="Your QuickDB account">
                            <div className="qdoc-callout">
                                <div>
                                    <p className="qdoc-text">
                                        Sign in once in the browser and the extension, desktop app and web portal share
                                        one account. There is no password: use an email link, Google or GitHub. In the
                                        portal you can:
                                    </p>
                                    <ul>
                                        <li>see and revoke the devices signed in to your account</li>
                                        <li>turn on two-factor authentication</li>
                                        <li>check today&apos;s usage and limits</li>
                                        <li>download or erase your data</li>
                                    </ul>
                                </div>
                                <Link href="/quickdb/login" className="btn-accent" prefetch={false}>
                                    Sign in or create an account
                                </Link>
                            </div>
                        </Section>

                        <Section id="desktop" title="Desktop app">
                            <ul className="qdoc-ruled">
                                {DESKTOP_POINTS.map(point => (
                                    <li key={point}>
                                        <p className="qdoc-text">{point}</p>
                                    </li>
                                ))}
                            </ul>
                        </Section>

                        <Section
                            id="reference"
                            title="Reference"
                            intro={
                                <>
                                    Every command is in the Command Palette (<kbd>Ctrl/Cmd+Shift+P</kbd>) under
                                    “QuickDB”.
                                </>
                            }
                        >
                            <div className="qdoc-subsection">
                                <h3 className="qdoc-h3">Commands</h3>
                                <div className="qdoc-commands">
                                    {COMMAND_GROUPS.map(group => (
                                        <div key={group.title}>
                                            <h4 className="qdoc-h3">{group.title}</h4>
                                            <ul>
                                                {group.commands.map(cmd => (
                                                    <li key={cmd}>{cmd}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="qdoc-subsection">
                                <h3 className="qdoc-h3">Keyboard shortcuts</h3>
                                <div className="qdoc-table-wrap">
                                    <table className="qdoc-table">
                                        <thead>
                                            <tr>
                                                <th scope="col">Shortcut</th>
                                                <th scope="col">Action</th>
                                                <th scope="col">Where</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {SHORTCUTS.map(s => (
                                                <tr key={s.keys}>
                                                    <td>
                                                        <kbd>{s.keys}</kbd>
                                                    </td>
                                                    <td>{s.action}</td>
                                                    <td>{s.context}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div className="qdoc-subsection">
                                <h3 className="qdoc-h3">Settings</h3>
                                <div className="qdoc-table-wrap">
                                    <table className="qdoc-table">
                                        <thead>
                                            <tr>
                                                <th scope="col">Setting</th>
                                                <th scope="col">What it controls</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {SETTINGS.map(s => (
                                                <tr key={s.key}>
                                                    <td>
                                                        <code>{s.key}</code>
                                                    </td>
                                                    <td>{s.description}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </Section>

                        <Section id="security" title="Security" intro="No secrets in the source, and nothing destructive happens without you seeing it first.">
                            <ul className="qdoc-ruled">
                                {SECURITY_POINTS.map(p => (
                                    <li key={p.title}>
                                        <h3 className="qdoc-h3">{p.title}</h3>
                                        <p className="qdoc-text">{p.body}</p>
                                    </li>
                                ))}
                            </ul>
                        </Section>

                        <Section id="troubleshooting" title="Troubleshooting">
                            <div className="qdoc-accordion">
                                {TROUBLESHOOTING.map(t => (
                                    <details key={t.problem}>
                                        <summary>{t.problem}</summary>
                                        <div className="qdoc-accordion-body">
                                            <p className="qdoc-text">{t.fix}</p>
                                        </div>
                                    </details>
                                ))}
                            </div>
                        </Section>
                    </main>
                </div>

                <footer className="qdoc-footer">
                    <span>QuickDB, built by Nazmul Haque</span>
                    <nav aria-label="Footer">
                        <Link href="/">Portfolio</Link>
                        <a href={LINKS.marketplace} target="_blank" rel="noopener noreferrer">
                            VS Code Marketplace
                        </a>
                        <a href={LINKS.openVsx} target="_blank" rel="noopener noreferrer">
                            Open VSX
                        </a>
                        <Link href="/quickdb/login" prefetch={false}>
                            Account portal
                        </Link>
                    </nav>
                </footer>
            </div>
        </div>
    );
}
