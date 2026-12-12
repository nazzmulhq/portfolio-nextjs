import type { MetadataRoute } from "next";
import {
    ALL_PAGES,
    DOCS_BASE,
    docHref,
} from "@src/components/quickdb-docs/nav";
import { LEGAL_PAGES } from "@src/components/quickdb-docs/legalPages";
import { allPostParams } from "@src/lib/blog/content";
import { BLOG_BASE, postHref } from "@src/lib/blog/series";
import {
    OFBIZ_BASE,
    getAllDomainKeys,
    getAllTableParams,
    ofbizDomainHref,
    ofbizTableHref,
} from "@src/lib/ofbiz/content";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
    const baseUrl = "https://nazzmulhaque.vercel.app";
    // QuickDB user guide: the docs home plus every page.
    const docs: MetadataRoute.Sitemap = [
        DOCS_BASE,
        ...ALL_PAGES.map(p => docHref(p.slug)),
        ...LEGAL_PAGES.map(p => docHref(p.slug)),
    ].map(path => ({
        url: `${baseUrl}${path}`,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: path === DOCS_BASE ? 0.9 : 0.7,
    }));
    // Blog: the index, each series home and every post.
    const blog: MetadataRoute.Sitemap = [
        { path: BLOG_BASE, priority: 0.9 },
        ...allPostParams().map(({ series, slug }) => ({
            path: postHref(series, slug),
            priority: slug === "" ? 0.8 : 0.6,
        })),
    ].map(({ path, priority }) => ({
        url: `${baseUrl}${path}`,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority,
    }));
    // OFBiz architecture & 860 tables.
    const ofbiz: MetadataRoute.Sitemap = [
        { path: OFBIZ_BASE, priority: 0.9 },
        ...getAllDomainKeys().map(domain => ({
            path: ofbizDomainHref(domain),
            priority: 0.8,
        })),
        ...getAllTableParams().map(({ domain, table }) => ({
            path: ofbizTableHref(domain, table),
            priority: 0.6,
        })),
    ].map(({ path, priority }) => ({
        url: `${baseUrl}${path}`,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority,
    }));
    return [
        {
            url: baseUrl,
            lastModified: new Date(),
            changeFrequency: "monthly",
            priority: 1.0,
        },
        {
            url: `${baseUrl}/cv`,
            lastModified: new Date(),
            changeFrequency: "monthly",
            priority: 0.8,
        },
        {
            url: `${baseUrl}/quick-cicd`,
            lastModified: new Date(),
            changeFrequency: "monthly",
            priority: 0.8,
        },
        ...docs,
        ...blog,
        ...ofbiz,
    ];
}
