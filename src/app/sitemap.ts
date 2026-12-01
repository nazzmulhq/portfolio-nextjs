import type { MetadataRoute } from "next";
import {
    ALL_PAGES,
    DOCS_BASE,
    docHref,
} from "@src/components/quickdb-docs/nav";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
    const baseUrl = "https://nazzmulhaque.vercel.app";
    // QuickDB user guide: the docs home plus every page.
    const docs: MetadataRoute.Sitemap = [
        DOCS_BASE,
        ...ALL_PAGES.map(p => docHref(p.slug)),
    ].map(path => ({
        url: `${baseUrl}${path}`,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: path === DOCS_BASE ? 0.85 : 0.7,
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
        {
            url: `${baseUrl}/quickdb`,
            lastModified: new Date(),
            changeFrequency: "monthly",
            priority: 0.9,
        },
        {
            url: `${baseUrl}/quickdb/activity`,
            lastModified: new Date(),
            changeFrequency: "daily",
            priority: 0.8,
        },
        ...docs,
    ];
}
