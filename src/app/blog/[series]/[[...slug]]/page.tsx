import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import BlogAd from "@src/components/blog/BlogAd";
import ProseEnhancer from "@src/components/blog/ProseEnhancer";
import {
    findPost,
    neighbors,
    postHtml,
    seriesMeta,
    trail,
} from "@src/lib/blog/content";
import {
    SERIES,
    isSeriesKey,
    postHref,
    seriesHref,
} from "@src/lib/blog/series";

// Every post is prerendered at build time; unknown slugs are a 404.
export const dynamic = "force-static";
export const dynamicParams = false;

type Params = { series: string; slug?: string[] };

const SITE = "https://bynazmul.com";

export async function generateStaticParams({
    params,
}: {
    params: { series: string };
}) {
    if (!isSeriesKey(params.series)) return [];
    return seriesMeta(params.series).order.map(slug => ({
        slug: slug ? slug.split("/") : [],
    }));
}

async function resolve(params: Promise<Params>) {
    const { series, slug = [] } = await params;
    if (!isSeriesKey(series)) return null;
    const key = slug.map(decodeURIComponent).join("/");
    const post = findPost(series, key);
    return post ? { series, key, post } : null;
}

export async function generateMetadata({
    params,
}: {
    params: Promise<Params>;
}): Promise<Metadata> {
    const hit = await resolve(params);
    if (!hit) return {};
    const { series, key, post } = hit;
    const info = SERIES[series];
    const title = key ? `${post.title} · ${info.name}` : info.title;
    const description = key ? post.description : info.description;
    const url = postHref(series, key);
    return {
        title,
        description,
        alternates: { canonical: url },
        keywords: [info.name, ...info.tags, post.title, "Bangla", "বাংলা"],
        openGraph: {
            title,
            description,
            url,
            type: "article",
            locale: "bn_BD",
            images: [{ url: "/images/person.png" }],
        },
        twitter: { card: "summary", title, description },
    };
}

export default async function BlogPost({
    params,
}: {
    params: Promise<Params>;
}) {
    const hit = await resolve(params);
    if (!hit) notFound();
    const { series, key, post } = hit;
    const info = SERIES[series];
    const html = postHtml(series, key);
    const groups = trail(series, key);
    const { prev, next } = neighbors(series, key);
    const isHome = key === "";

    const jsonLd = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "TechArticle",
                headline: post.title,
                description: post.description,
                url: `${SITE}${postHref(series, key)}`,
                inLanguage: "bn",
                isPartOf: {
                    "@type": "CreativeWorkSeries",
                    name: info.title,
                    url: `${SITE}${seriesHref(series)}`,
                },
                author: { "@type": "Person", name: "Nazmul Haque", url: SITE },
                isBasedOn: info.source.url,
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    { name: "Blog", item: `${SITE}/#blog` },
                    { name: info.name, item: `${SITE}${seriesHref(series)}` },
                    ...(isHome
                        ? []
                        : [
                              {
                                  name: post.title,
                                  item: `${SITE}${postHref(series, key)}`,
                              },
                          ]),
                ].map((e, i) => ({ "@type": "ListItem", position: i + 1, ...e })),
            },
        ],
    };

    return (
        <>
            <main className="bl-main" id="blog-content">
                <script
                    type="application/ld+json"
                    // Static JSON-LD with "<" escaped.
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
                    }}
                />
                <article className="bl-article" lang="bn">
                    <header className="bl-post-head">
                        <p className="bl-crumbs">
                            <Link href="/#blog">Blog</Link>
                            <span aria-hidden="true">/</span>
                            <Link href={seriesHref(series)}>{info.name}</Link>
                            {groups.map(g => (
                                <span key={g.title} className="bl-crumb-group">
                                    <span aria-hidden="true">/</span>
                                    {g.slug !== undefined && g.slug !== key ? (
                                        <Link href={postHref(series, g.slug)}>
                                            {g.title}
                                        </Link>
                                    ) : (
                                        <span>{g.title}</span>
                                    )}
                                </span>
                            ))}
                        </p>
                        {post.eyebrow && (
                            <p className="bl-eyebrow">
                                {/^[\d০-৯]/.test(post.eyebrow)
                                    ? `পাঠ ${post.eyebrow}`
                                    : post.eyebrow}
                            </p>
                        )}
                        {post.titleHtml ? (
                            <h1
                                className="bl-h1"
                                // Imported title with inline <code>.
                                dangerouslySetInnerHTML={{ __html: post.titleHtml }}
                            />
                        ) : (
                            <h1 className="bl-h1">{post.title}</h1>
                        )}
                        {isHome && <p className="bl-lead">{info.description}</p>}
                        {post.english && (
                            <p className="bl-post-meta">
                                <a
                                    href={post.english}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    মূল ইংরেজি পাতা ↗
                                </a>
                            </p>
                        )}
                    </header>
                    <div
                        id="blog-prose"
                        className={`bl-prose bl-prose-${series}`}
                        // Generated by scripts/blog from the source repos.
                        dangerouslySetInnerHTML={{ __html: html }}
                    />
                    <ProseEnhancer targetId="blog-prose" widgets={series === "ml"} />
                </article>
                <BlogAd key={postHref(series, key)} />

                <nav className="bl-pager" aria-label="আগের ও পরের পোস্ট">
                    {prev ? (
                        <Link href={postHref(series, prev.slug)} className="bl-pager-prev">
                            <span>← আগের</span>
                            <strong>{prev.title}</strong>
                        </Link>
                    ) : (
                        <span />
                    )}
                    {next && (
                        <Link href={postHref(series, next.slug)} className="bl-pager-next">
                            <span>পরের →</span>
                            <strong>{next.title}</strong>
                        </Link>
                    )}
                </nav>

                <footer className="bl-footer" lang="bn">
                    <p>
                        উৎস:{" "}
                        <a
                            href={info.source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            {info.source.label}
                        </a>{" "}
                        ({info.source.license})
                    </p>
                    <p>{info.note}</p>
                    <p>
                        <Link href="/#blog">সব ব্লগ</Link> ·{" "}
                        <Link href="/">Nazmul Haque</Link>
                    </p>
                </footer>
            </main>

            {post.toc.length > 1 && (
                <nav className="bl-toc" aria-label="এই পাতায়" lang="bn">
                    <p className="bl-toc-title">এই পাতায়</p>
                    <ul>
                        {post.toc.map(h => (
                            <li key={h.id} className={h.level > 2 ? "is-sub" : undefined}>
                                <a href={`#${h.id}`}>{h.text}</a>
                            </li>
                        ))}
                    </ul>
                </nav>
            )}
        </>
    );
}
