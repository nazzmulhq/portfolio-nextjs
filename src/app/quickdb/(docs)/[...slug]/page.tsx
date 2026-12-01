import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Blocks, { tocOf } from "@src/components/quickdb-docs/Blocks";
import DocsShell from "@src/components/quickdb-docs/DocsShell";
import Inline, { plain } from "@src/components/quickdb-docs/Inline";
import {
    ALL_PAGES,
    DOCS_BASE,
    docHref,
    findPage,
    neighbors,
    sectionOf,
} from "@src/components/quickdb-docs/nav";

// Every guide page is prerendered at build time; unknown slugs are a 404.
export const dynamic = "force-static";
export const dynamicParams = false;

type Params = { slug: string[] };

export function generateStaticParams(): Params[] {
    return ALL_PAGES.map(p => ({ slug: p.slug.split("/") }));
}

const SITE = "https://nazzmulhaque.vercel.app";

export async function generateMetadata({
    params,
}: {
    params: Promise<Params>;
}): Promise<Metadata> {
    const { slug } = await params;
    const page = findPage(slug.join("/"));
    if (!page) return {};
    const section = sectionOf(page.slug);
    const title = `${page.title} · QuickDB docs`;
    const description = plain(page.lead);
    const url = docHref(page.slug);
    const firstShot = page.blocks.find(
        b => b.t === "shot" || (b.t === "steps" && b.items.some(i => i.shot)),
    );
    const shotId =
        firstShot?.t === "shot"
            ? firstShot.id
            : firstShot?.t === "steps"
              ? firstShot.items.find(i => i.shot)?.shot
              : undefined;
    const image = shotId
        ? `/images/quickdb-docs/${shotId}.webp`
        : "/images/quickdb.png";
    return {
        title,
        description,
        alternates: { canonical: url },
        keywords: [
            "QuickDB",
            "VS Code database client",
            page.title,
            section?.title ?? "",
            "user guide",
        ],
        openGraph: {
            title,
            description,
            url,
            type: "article",
            images: [{ url: image }],
        },
        twitter: {
            card: "summary_large_image",
            title,
            description,
            images: [image],
        },
    };
}

export default async function QuickDbDocPage({
    params,
}: {
    params: Promise<Params>;
}) {
    const { slug } = await params;
    const page = findPage(slug.join("/"));
    if (!page) notFound();
    const section = sectionOf(page.slug);
    const { prev, next } = neighbors(page.slug);

    const jsonLd = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "TechArticle",
                headline: page.title,
                description: plain(page.lead),
                url: `${SITE}${docHref(page.slug)}`,
                about: {
                    "@type": "SoftwareApplication",
                    name: "QuickDB",
                    applicationCategory: "DeveloperApplication",
                },
                author: { "@type": "Person", name: "Nazmul Haque", url: SITE },
                inLanguage: "en",
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    {
                        "@type": "ListItem",
                        position: 1,
                        name: "QuickDB",
                        item: `${SITE}/quickdb`,
                    },
                    {
                        "@type": "ListItem",
                        position: 2,
                        name: "Docs",
                        item: `${SITE}${DOCS_BASE}`,
                    },
                    {
                        "@type": "ListItem",
                        position: 3,
                        name: page.title,
                        item: `${SITE}${docHref(page.slug)}`,
                    },
                ],
            },
        ],
    };

    return (
        <DocsShell
            current={page.slug}
            toc={tocOf(page.blocks)}
            prev={prev}
            next={next}
        >
            <script
                type="application/ld+json"
                // Static JSON-LD with "<" escaped.
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
                }}
            />
            <p className="qd-breadcrumb">
                <span>Docs</span>
                <span aria-hidden="true">/</span>
                <span>{section?.title}</span>
            </p>
            <h1 className="qd-h1">{page.title}</h1>
            <p className="qd-lead">
                <Inline text={page.lead} />
            </p>
            <Blocks blocks={page.blocks} />
        </DocsShell>
    );
}
