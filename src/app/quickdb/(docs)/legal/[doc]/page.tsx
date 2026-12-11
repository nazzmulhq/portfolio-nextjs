import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Blocks, { tocOf } from "@src/components/quickdb-docs/Blocks";
import DocsPage from "@src/components/quickdb-docs/DocsPage";
import Inline, { plain } from "@src/components/quickdb-docs/Inline";
import { LEGAL_PAGES, findLegalPage } from "@src/components/quickdb-docs/legalPages";
import { docHref } from "@src/components/quickdb-docs/nav";
import { LEGAL_UPDATED } from "@src/lib/qdb/legal";

// Terms, Privacy and Refunds: prerendered and public, as Paddle's review needs
// (no login, always 200). Unknown names are a 404.
export const dynamic = "force-static";
export const dynamicParams = false;

type Params = { doc: string };

export function generateStaticParams(): Params[] {
    return LEGAL_PAGES.map(p => ({ doc: p.slug.split("/")[1] }));
}

export async function generateMetadata({
    params,
}: {
    params: Promise<Params>;
}): Promise<Metadata> {
    const page = findLegalPage((await params).doc);
    if (!page) return {};
    const title = `${page.title} · QuickDB`;
    const description = plain(page.lead);
    const url = docHref(page.slug);
    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: { title, description, url, type: "article" },
    };
}

export default async function QuickDbLegalPage({
    params,
}: {
    params: Promise<Params>;
}) {
    const page = findLegalPage((await params).doc);
    if (!page) notFound();
    const others = LEGAL_PAGES.filter(p => p !== page);

    return (
        <DocsPage toc={tocOf(page.blocks)}>
            <p className="qd-breadcrumb">
                <span>Docs</span>
                <span aria-hidden="true">/</span>
                <span>Legal</span>
            </p>
            <h1 className="qd-h1">{page.title}</h1>
            <p className="qd-lead">
                <Inline text={page.lead} />
            </p>
            <p className="qd-legal-meta">
                {page.version && <>Version {page.version} · </>}
                Last updated {LEGAL_UPDATED}
            </p>
            <div className="qd-legal">
                <Blocks blocks={page.blocks} />
            </div>
            <p className="qd-legal-meta">
                See also:{" "}
                {others.map((p, i) => (
                    <span key={p.slug}>
                        {i > 0 && " · "}
                        <Link href={docHref(p.slug)}>{p.title}</Link>
                    </span>
                ))}
            </p>
        </DocsPage>
    );
}
