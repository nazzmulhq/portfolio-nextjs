import type { Metadata } from "next";
import Link from "next/link";
import Clip from "@src/components/quickdb-docs/Clip";
import { CLIPS } from "@src/components/quickdb-docs/clips";
import Codicon from "@src/components/quickdb-docs/Codicon";
import DocsPage from "@src/components/quickdb-docs/DocsPage";
import InstallPanel from "@src/components/quickdb-docs/InstallPanel";
import { plain } from "@src/components/quickdb-docs/Inline";
import {
    ALL_PAGES,
    DOCS_BASE,
    GROUP_ICON,
    PAGE_ICON,
    SECTIONS,
    docHref,
} from "@src/components/quickdb-docs/nav";
import { LINKS } from "@src/components/quickdb-docs/product";
import { TOUR } from "@src/components/quickdb-docs/tour";

export const dynamic = "force-static";

const TITLE =
    "QuickDB: database client for VS Code, documentation and user guide";
const DESCRIPTION = `Step-by-step guide to QuickDB with real screenshots: connect to 85 databases, query, edit tables, build charts and dashboards, draw ER diagrams, compare schemas and connect AI agents over MCP. ${ALL_PAGES.length} pages.`;

export const metadata: Metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: DOCS_BASE },
    openGraph: {
        title: TITLE,
        description: DESCRIPTION,
        url: DOCS_BASE,
        type: "website",
        images: [
            {
                url: "/images/quickdb-docs/viz-05-line.webp",
                width: 1600,
                height: 1000,
                alt: "A QuickDB chart built from a query",
            },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: TITLE,
        description: DESCRIPTION,
        images: ["/images/quickdb-docs/viz-05-line.webp"],
    },
};

const SECTION_BLURB: Record<string, string> = {
    "Get started":
        "Install QuickDB, connect your first database and run a query.",
    Connections:
        "Create and manage connections, browse the schema, and view, edit and design tables.",
    Dashboard:
        "Boards of live charts, tables and KPI cards, each with its own query.",
    Query: "SQL Console, Query Builder, ERD Diagram, Aggregation Builder, Pivot Table and SQL Snippets.",
    "Import / Export & Backup":
        "Import Database, Export Database, Backup Database, Restore Database and Transfer Data.",
    "Compare & Move Data": "Data Compare, Schema Compare and Seed Data.",
    "Insights & Health":
        "Database Health, Data Profile, Index Analysis, Query Profiler, Server Monitor, Monitoring History and Scheduled Jobs.",
    "Design & Generate": "Code Generator, Schema Docs and Migration Generator.",
    Security: "Users & Privileges: roles, grants and row-level security.",
    AI: "AI Settings, AI SQL Assistant, AI Chat, AI Advisor, AI Data Quality and ML Playground.",
    MCP: "MCP Tools, and Setup MCP for AI Clients such as Claude or Cursor.",
    "Query History": "Every query you ran, with its connection and time.",
    "Saved Queries": "Queries you keep under a name, and the query library.",
    Charts: "Charts from any query result, and the 252-style chart gallery.",
    "More features": "Autocomplete and linting in the SQL editor.",
    Reference: "Databases, commands, shortcuts, settings and troubleshooting.",
};

/** A page's lead, down to its first sentence, for the overview lists. */
function summary(lead: string): string {
    const text = plain(lead);
    const first = /^.*?[.!?](?=\s|$)/.exec(text);
    return first ? first[0] : text;
}

const tour = TOUR.filter(t => t.clip in CLIPS);

/** Pages that open with a clip of the tool at work. */
const hasClip = (p: { blocks: { t: string }[] }) =>
    p.blocks.some(b => b.t === "clip");

const SITE = "https://nazzmulhaque.vercel.app";

// /quickdb is QuickDB's home on the site, so it also describes the app itself.
const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "QuickDB",
    url: `${SITE}${DOCS_BASE}`,
    image: `${SITE}/images/quickdb-docs/viz-05-line.webp`,
    operatingSystem: "Windows, macOS, Linux",
    applicationCategory: "DeveloperApplication",
    downloadUrl: LINKS.marketplace,
    installUrl: LINKS.marketplace,
    description: DESCRIPTION,
    featureList: SECTIONS.map(s => s.title),
    softwareHelp: { "@type": "CreativeWork", url: `${SITE}${DOCS_BASE}` },
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    author: { "@type": "Person", name: "Nazmul Haque", url: SITE },
};

export default function QuickDbDocsHome() {
    return (
        <DocsPage>
            <script
                type="application/ld+json"
                // Static JSON-LD with "<" escaped.
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
                }}
            />
            <p className="qd-breadcrumb">
                <span>Docs</span>
            </p>
            <h1 className="qd-h1">QuickDB documentation</h1>
            <p className="qd-lead">
                QuickDB is a database client for VS Code and the editors built
                on it. Connect to 85 databases, query and edit them, chart and
                compare them, and let AI agents work with them over MCP. This
                guide walks through every feature step by step, with screenshots
                of the real extension.
            </p>

            <InstallPanel />

            <Clip
                id="tour-chart"
                caption="From a query's result to a chart: a title, bars coloured by status, then revenue as the value. See [Create a chart](/quickdb/visualize/charts). Every clip in this guide is a real recording of QuickDB in VS Code."
                priority
            />

            <h2 className="qd-h2" id="start-here">
                Start here
            </h2>
            <ol className="qd-start">
                {SECTIONS[0].pages.map((p, i) => (
                    <li key={p.slug}>
                        <span className="qd-start-n">{i + 1}</span>
                        <Link href={docHref(p.slug)}>
                            <strong>{p.title}</strong>
                            <span>{p.lead}</span>
                        </Link>
                    </li>
                ))}
            </ol>

            <h2 className="qd-h2" id="tour">
                See it in action
            </h2>
            <p className="qd-p">
                The headline features, each in a few seconds of real use. Click
                one for its step-by-step page.
            </p>
            <ul className="qd-tour">
                {tour.map(t => (
                    <li key={t.clip}>
                        <Link href={docHref(t.slug)} className="qd-tour-card">
                            <Clip
                                id={t.clip}
                                bare
                                sizes="(max-width: 700px) 100vw, 26rem"
                            />
                            <strong>{t.title}</strong>
                            <span>{t.text}</span>
                        </Link>
                    </li>
                ))}
            </ul>

            <h2 className="qd-h2" id="overview">
                Everything QuickDB can do
            </h2>
            <p className="qd-p">
                Every tool and feature, grouped the way QuickDB&apos;s own
                sidebar groups them, with a page each in this guide. Pages with
                a play mark
                <span className="qd-has-clip" aria-hidden="true" /> open with a
                short clip of the tool at work.
            </p>
            <div className="qd-overview">
                {SECTIONS.map(s => {
                    const groupIcon =
                        GROUP_ICON.get(s.title) ??
                        (s.pages.length === 1
                            ? PAGE_ICON.get(s.pages[0].slug)
                            : undefined);
                    return (
                        <section key={s.title} className="qd-overview-group">
                            <h3 className="qd-overview-title">
                                {groupIcon && (
                                    <Codicon
                                        name={groupIcon.icon}
                                        color={groupIcon.color}
                                    />
                                )}
                                <span>{s.title}</span>
                                <span className="qd-count">
                                    {s.pages.length}
                                </span>
                            </h3>
                            <p className="qd-overview-blurb">
                                {SECTION_BLURB[s.title]}
                            </p>
                            <ul className="qd-overview-list">
                                {s.pages.map(p => {
                                    const icon = PAGE_ICON.get(p.slug);
                                    return (
                                        <li key={p.slug}>
                                            <Link href={docHref(p.slug)}>
                                                {icon ? (
                                                    <Codicon
                                                        name={icon.icon}
                                                        color={icon.color}
                                                    />
                                                ) : (
                                                    <span
                                                        className="qd-ico"
                                                        aria-hidden="true"
                                                    />
                                                )}
                                                <strong>
                                                    {p.title}
                                                    {hasClip(p) && (
                                                        <>
                                                            <span
                                                                className="qd-has-clip"
                                                                aria-hidden="true"
                                                            />
                                                            <span className="sr-only">
                                                                {" "}
                                                                (with a clip)
                                                            </span>
                                                        </>
                                                    )}
                                                </strong>
                                                <span>{summary(p.lead)}</span>
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    );
                })}
            </div>
        </DocsPage>
    );
}
