import type { Metadata } from "next";
import Link from "next/link";
import BlogDrawer from "@src/components/blog/BlogDrawer";
import {
    BlogBarTitle,
    BlogMenuButton,
} from "@src/components/blog/BlogMobileBar";
import ThemeToggle from "@src/components/ThemeToggle";
import { postCount, seriesOutline } from "@src/lib/blog/content";
import {
    BLOG_BASE,
    SERIES,
    SERIES_KEYS,
    postHref,
    seriesHref,
} from "@src/lib/blog/series";

export const dynamic = "force-static";

const description =
    "Long-form guides in easy Bangla: Python 3.15 from A to Z, the complete FastAPI, Pydantic and SQLAlchemy documentation, and Google's Machine Learning Crash Course.";

export const metadata: Metadata = {
    title: "Blog",
    description,
    alternates: { canonical: BLOG_BASE },
    openGraph: {
        title: "Blog | Nazmul Haque",
        description,
        url: BLOG_BASE,
        type: "website",
        images: [{ url: "/images/person.png" }],
    },
};

const toBn = (n: number) =>
    String(n).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[Number(d)]);

export default function BlogIndex() {
    const series = SERIES_KEYS.map(k => ({
        info: SERIES[k],
        count: postCount(k),
        outline: seriesOutline(k),
    }));
    const total = series.reduce((a, s) => a + s.count, 0);

    return (
        <div className="bl bl-index">
            <div aria-hidden className="bl-backdrop" />
            <header className="bl-top">
                <div className="bl-top-inner">
                    <BlogMenuButton />
                    <BlogBarTitle name="Blog" />
                    <Link href="/" className="bl-brand" aria-label="Home">
                        <span className="bl-brand-mark">NH</span>
                        <span className="bl-brand-name">Nazmul Haque</span>
                    </Link>
                    <span className="bl-brand-blog is-current">Blog</span>
                    <nav className="bl-series-tabs" aria-label="ব্লগ সিরিজ">
                        {SERIES_KEYS.map(k => (
                            <Link key={k} href={seriesHref(k)}>
                                {SERIES[k].name}
                            </Link>
                        ))}
                    </nav>
                    <span className="bl-top-spacer" />
                    <ThemeToggle />
                </div>
            </header>
            <BlogDrawer
                seriesLinks={SERIES_KEYS.map(k => ({
                    key: k,
                    name: SERIES[k].name,
                    href: seriesHref(k),
                }))}
            />

            <main className="bl-index-main" lang="bn">
                <section className="bl-hero">
                    <p className="eyebrow">Blog · Easy Bangla</p>
                    <h1 className="bl-hero-title">
                        শেখার জন্য লেখা,{" "}
                        <span className="text-gradient">সহজ বাংলায়</span>
                    </h1>
                    <p className="bl-hero-lead">
                        Python-এর গোড়া থেকে API বানানো আর মেশিন লার্নিং
                        পর্যন্ত: প্রতিটি টপিক, প্রতিটি ফাংশন আর প্রতিটি ধারণা
                        উদাহরণসহ ব্যাখ্যা করা। {toBn(series.length)}টি সিরিজ,
                        মোট {toBn(total)}টি পোস্ট।
                    </p>
                    <p className="bl-hero-en" lang="en">
                        {description}
                    </p>
                </section>

                <section className="bl-cards" aria-label="সিরিজ">
                    {series.map(({ info, count, outline }) => (
                        <article key={info.key} className="bl-card glass-card">
                            <Link
                                href={seriesHref(info.key)}
                                className="bl-card-cover"
                                tabIndex={-1}
                                aria-hidden="true"
                            >
                                <img
                                    src={`/blog-assets/covers/${info.key}.svg`}
                                    alt=""
                                    width={1280}
                                    height={720}
                                    loading="lazy"
                                />
                            </Link>
                            <div className="bl-card-head">
                                <p className="eyebrow">
                                    {info.tags.join(" · ")}
                                </p>
                                <span className="chip">
                                    {toBn(count)} পোস্ট
                                </span>
                            </div>
                            <h2>
                                <Link href={seriesHref(info.key)}>
                                    {info.title}
                                </Link>
                            </h2>
                            <p className="bl-card-desc">{info.description}</p>
                            <p className="bl-card-en" lang="en">
                                {info.descriptionEn}
                            </p>
                            <ul className="bl-card-outline">
                                {outline.map(o => (
                                    <li key={o.title}>
                                        {o.first !== undefined ? (
                                            <Link
                                                href={postHref(
                                                    info.key,
                                                    o.first,
                                                )}
                                            >
                                                {o.title}
                                            </Link>
                                        ) : (
                                            <span>{o.title}</span>
                                        )}
                                        {o.count > 1 && (
                                            <small>{toBn(o.count)}</small>
                                        )}
                                    </li>
                                ))}
                            </ul>
                            <div className="bl-card-actions">
                                <Link
                                    href={seriesHref(info.key)}
                                    className="btn-accent"
                                >
                                    পড়া শুরু করুন
                                </Link>
                                <a
                                    href={info.source.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn-ghost"
                                >
                                    মূল উৎস ↗
                                </a>
                            </div>
                        </article>
                    ))}
                </section>

                <footer className="bl-footer bl-index-footer">
                    <p>
                        Python সিরিজ docs.python.org-এর Python 3.15 ডকুমেন্টেশন
                        (PSF License) পড়ে নিজের ভাষায় লেখা। FastAPI, Pydantic
                        ও SQLAlchemy-এর লেখাগুলো তাদের অফিসিয়াল ডকুমেন্টেশনের
                        (MIT লাইসেন্স) ভিত্তিতে; মেশিন লার্নিং সিরিজ Google
                        Machine Learning Crash Course-এর (CC BY 4.0) বাংলা
                        সংস্করণ।
                    </p>
                    <p>
                        <Link href="/">← Portfolio</Link>
                    </p>
                </footer>
            </main>
        </div>
    );
}
