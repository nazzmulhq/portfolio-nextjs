import {
    SITE_HEADERS_SOURCE,
    SITE_SECURITY_HEADERS,
} from "./security-headers.mjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
    basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
    images: {
        unoptimized: true,
    },
    // Don't advertise the framework (X-Powered-By: Next.js).
    poweredByHeader: false,

    reactStrictMode: true,
    reactCompiler: true,
    serverExternalPackages: ["pdfkit", "mysql2", "nodemailer"],
    async headers() {
        // The QuickDB portal and API get theirs from src/proxy.ts.
        return [
            { source: SITE_HEADERS_SOURCE, headers: SITE_SECURITY_HEADERS },
        ];
    },
    async redirects() {
        return [
            {
                // Member settings used to live under the admin path.
                source: "/quickdb/admin/settings/:path*",
                destination: "/quickdb/settings/:path*",
                permanent: true,
            },
            // Member pages that were removed. The portal keeps four pages: Plan &
            // billing and Profile for members, Plans & permissions and Users &
            // billing for staff.
            { source: "/quickdb/dashboard", destination: "/quickdb/settings/billing", permanent: false },
            { source: "/quickdb/settings/usage", destination: "/quickdb/settings/billing", permanent: true },
            { source: "/quickdb/settings/security", destination: "/quickdb/settings/account", permanent: true },
            ...[
                "/quickdb/settings/app/:path*",
                "/quickdb/settings/data/:path*",
                "/quickdb/settings/trusted-contact",
                "/quickdb/settings/parental-controls",
            ].map(source => ({ source, destination: "/quickdb/settings/account", permanent: true })),
            // Admin pages folded into the two admin pages.
            ...["/quickdb/admin/features", "/quickdb/admin/access"].map(source => ({
                source,
                destination: "/quickdb/admin/plans",
                permanent: true,
            })),
            ...["subscriptions", "devices"].map(page => ({
                source: `/quickdb/admin/${page}`,
                destination: "/quickdb/admin/users",
                permanent: true,
            })),
            // The admin sign-in page is gone: staff use the member sign-in.
            { source: "/quickdb/admin/login", destination: "/quickdb/login", permanent: false },
            { source: "/quickdb/admin/plans/:planId", destination: "/quickdb/admin/plans?plan=:planId", permanent: true },
            { source: "/quickdb/admin/users/:userId", destination: "/quickdb/admin/users?manage=:userId", permanent: true },
            { source: "/quickdb/api-docs", destination: "/quickdb", permanent: true },
            // The extension and desktop app open these web pages under their API
            // base (<origin>/api/quickdb), where QuickDB's FastAPI service served them.
            {
                source: "/api/quickdb/billing",
                destination: "/quickdb/settings/billing",
                permanent: false,
            },
            {
                source: "/api/quickdb/admin",
                destination: "/quickdb/admin/users",
                permanent: false,
            },
            {
                // The user guide moved from /quickdb/docs to /quickdb.
                source: "/quickdb/docs",
                destination: "/quickdb",
                permanent: true,
            },
            {
                source: "/quickdb/docs/:path*",
                destination: "/quickdb/:path*",
                permanent: true,
            },
            // Guide pages that covered several tools, now one page per tool.
            ...[
                ["visualize/pivot-aggregate", "query/pivot"],
                ["data/import-export", "data/import"],
                ["schema/generate", "schema/code"],
                ["tools/performance", "tools/indexes"],
                ["ai/assistants", "ai/sql"],
            ].map(([from, to]) => ({
                source: `/quickdb/${from}`,
                destination: `/quickdb/${to}`,
                permanent: true,
            })),
        ];
    },
    async rewrites() {
        return [
            {
                source: "/p/quickdb/:path*",
                destination: "/quickdb/:path*",
            },
            // The extension and desktop app call the paths of QuickDB's original
            // FastAPI service (/v1/auth/me, /api/v1/oauth/token, …), so one client
            // build works against either server. The handlers here have no prefix.
            {
                source: "/api/quickdb/v1/:path*",
                destination: "/api/quickdb/:path*",
            },
            {
                source: "/api/quickdb/api/v1/:path*",
                destination: "/api/quickdb/:path*",
            },
        ];
    },
};

export default nextConfig;
