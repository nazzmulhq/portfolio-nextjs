import Link from "next/link";
import { FC } from "react";
import { postCount } from "@src/lib/blog/content";
import {
    BLOG_BASE,
    SERIES,
    SERIES_KEYS,
    seriesHref,
} from "@src/lib/blog/series";
import SectionHeading from "./SectionHeading";

const ArrowIcon = () => (
    <svg
        aria-hidden
        className="project-arrow h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        viewBox="0 0 24 24"
    >
        <path
            d="M5 12h14m0 0-6-6m6 6-6 6"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

/**
 * The blog's series as cards with their covers (drawn by
 * scripts/blog/make_covers.py), newest series first and widest. The card
 * look is shared with Works (.project).
 */
const Blog: FC = () => {
    const series = SERIES_KEYS.map(k => ({
        info: SERIES[k],
        count: postCount(k),
    }));
    const total = series.reduce((a, s) => a + s.count, 0);

    return (
        <section
            className="home-section mx-auto w-full max-w-6xl px-5 sm:px-8"
            id="blog"
        >
            <SectionHeading
                comment="what I write"
                lede={`Long-form guides in easy Bangla, every concept explained with examples: ${series.length} series, ${total} posts.`}
                title="From the blog"
            />

            <div className="work-grid blog-grid mt-8 sm:mt-10">
                {series.map(({ info, count }, i) => (
                    <article
                        className={`project${i === 0 ? " project--featured" : ""}`}
                        data-reveal
                        key={info.key}
                    >
                        <div className="project-media">
                            <img
                                alt=""
                                height={720}
                                loading="lazy"
                                src={`/blog-assets/covers/${info.key}.svg`}
                                width={1280}
                            />
                        </div>

                        <div className="project-body">
                            <p className="project-kind">
                                {info.tags
                                    .filter(t => t !== "Bangla")
                                    .join(" · ")}
                            </p>
                            <h3 className="project-title">
                                <Link href={seriesHref(info.key)}>
                                    {info.titleEn}
                                </Link>
                            </h3>
                            <p className="project-desc text-sm leading-relaxed text-muted">
                                {info.descriptionEn}
                            </p>
                            <p className="blog-card-meta">
                                {count} posts · in Bangla
                            </p>
                            <p aria-hidden className="project-link">
                                Start reading
                                <ArrowIcon />
                            </p>
                        </div>
                    </article>
                ))}
            </div>

            <div className="mt-8 flex justify-center sm:justify-start">
                <Link className="pf-btn pf-btn--line" href={BLOG_BASE}>
                    All blog series
                </Link>
            </div>
        </section>
    );
};

export default Blog;
