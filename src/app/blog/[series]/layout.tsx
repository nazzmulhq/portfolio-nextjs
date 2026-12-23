import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import {
    BlogBarTitle,
    BlogMenuButton,
} from "@src/components/blog/BlogMobileBar";
import BlogMotion from "@src/components/blog/BlogMotion";
import BlogSearch from "@src/components/blog/BlogSearch";
import BlogSidebar from "@src/components/blog/BlogSidebar";
import HomeBackground from "@src/components/home/HomeBackground";
import ThemeToggle from "@src/components/ThemeToggle";
import { searchIndex, sidebarNav } from "@src/lib/blog/content";
import {
    SERIES,
    SERIES_KEYS,
    isSeriesKey,
    seriesHref,
} from "@src/lib/blog/series";

export const dynamicParams = false;

export function generateStaticParams() {
    return SERIES_KEYS.map(series => ({ series }));
}

/**
 * The frame of one series: header (series switcher, search, theme) and the
 * sidebar. It stays mounted while you move between that series' posts.
 */
export default async function SeriesLayout({
    children,
    params,
}: {
    children: ReactNode;
    params: Promise<{ series: string }>;
}) {
    const { series } = await params;
    if (!isSeriesKey(series)) notFound();
    const info = SERIES[series];
    const base = seriesHref(series);
    const seriesLinks = SERIES_KEYS.map(k => ({
        key: k,
        name: SERIES[k].name,
        href: seriesHref(k),
    }));

    return (
        <div className="bl">
            <div aria-hidden className="bl-backdrop">
                <HomeBackground />
                <div className="bl-backdrop-scrim" />
            </div>
            <BlogMotion />
            <header className="bl-top">
                <div className="bl-top-inner">
                    <BlogMenuButton />
                    <BlogBarTitle name={info.name} />
                    <Link href="/" className="bl-brand" aria-label="Home">
                        <span className="bl-brand-mark">NH</span>
                        <span className="bl-brand-name">Nazmul Haque</span>
                    </Link>
                    <Link href="/#blog" className="bl-brand-blog">
                        Blog
                    </Link>
                    <nav className="bl-series-tabs" aria-label="ব্লগ সিরিজ">
                        {SERIES_KEYS.map(k => (
                            <Link
                                key={k}
                                href={seriesHref(k)}
                                className={
                                    k === series ? "is-current" : undefined
                                }
                                aria-current={k === series ? "true" : undefined}
                            >
                                {SERIES[k].name}
                            </Link>
                        ))}
                    </nav>
                    <BlogSearch
                        base={base}
                        index={searchIndex(series)}
                        label={`${info.name}-এ খুঁজুন`}
                    />
                    <ThemeToggle />
                </div>
            </header>
            <div className="bl-layout">
                <BlogSidebar
                    seriesKey={series}
                    base={base}
                    homeTitle={info.title}
                    nodes={sidebarNav(series)}
                    seriesLinks={seriesLinks}
                />
                {children}
            </div>
        </div>
    );
}
