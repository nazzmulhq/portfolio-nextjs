import type { Metadata } from "next";
import Link from "next/link";
import Figure from "@src/components/quickdb-docs/Figure";
import DocsPage from "@src/components/quickdb-docs/DocsPage";
import {
    ALL_PAGES,
    DOCS_BASE,
    SECTIONS,
    docHref,
} from "@src/components/quickdb-docs/nav";
import { LINKS } from "@src/components/quickdb-docs/product";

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
        "Every engine's fields, SSL and SSH tunnels, and the schema explorer.",
    Tables: "Browse and edit rows, follow foreign keys, and create or change tables.",
    "Dashboard & charts":
        "Live dashboards, charts from any query and a 252-style gallery.",
    Query: "The SQL console, the visual builder, ER diagrams, pivots, history and snippets.",
    "Import / Export & Backup":
        "Import and export in many formats, back up, restore and transfer data.",
    "Compare & Move Data":
        "Diff two tables or two schemas, and generate realistic test data.",
    "Insights & Health":
        "Table sizes, column profiles, indexes, query plans, server load and scheduled jobs.",
    "Design & Generate":
        "Typed code, schema docs and migrations from your database.",
    Security: "Database users, roles, grants and row-level security.",
    AI: "Set up a provider, then let AI write SQL, chat about data and review tables.",
    MCP: "QuickDB's MCP tools, and connecting AI agents such as Claude or Cursor.",
    Reference: "Databases, commands, shortcuts, settings and troubleshooting.",
};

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
                QuickDB is a database client for VS Code. This guide walks
                through every feature step by step, with screenshots of the real
                extension, so you always know where to click and what happens
                next.
            </p>

            <Figure
                id="viz-05-line"
                caption="From a query to a chart in three clicks: see [Create a chart](/quickdb/visualize/charts)."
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

            <h2 className="qd-h2" id="explore">
                Explore the docs
            </h2>
            <ul className="qd-cards">
                {SECTIONS.map(s => (
                    <li key={s.title}>
                        <div className="qd-card qd-card-section">
                            <Link
                                href={docHref(s.pages[0].slug)}
                                className="qd-card-title"
                            >
                                <strong>{s.title}</strong>
                                <span className="qd-count">
                                    {s.pages.length}
                                </span>
                            </Link>
                            <span>{SECTION_BLURB[s.title]}</span>
                            <ul className="qd-card-links">
                                {s.pages.map(p => (
                                    <li key={p.slug}>
                                        <Link href={docHref(p.slug)}>
                                            {p.title}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </li>
                ))}
            </ul>
        </DocsPage>
    );
}
