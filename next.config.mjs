/** @type {import('next').NextConfig} */
const nextConfig = {
    basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
    images: {
        unoptimized: true,
    },

    reactStrictMode: true,
    reactCompiler: true,
    experimental: {
        serverActions: {
            bodySizeLimit: "10mb",
        },
    },
    serverExternalPackages: ["pdfkit", "mysql2", "nodemailer"],
    async redirects() {
        return [
            {
                // Member settings used to live under the admin path.
                source: "/quickdb/admin/settings/:path*",
                destination: "/quickdb/settings/:path*",
                permanent: true,
            },
        ];
    },
    async rewrites() {
        return [
            {
                source: "/p/quickdb/:path*",
                destination: "/quickdb/:path*",
            },
            {
                source: "/quickdb/telemetry",
                destination: "/quickdb/activity",
            },
            {
                source: "/quickdb/analytics",
                destination: "/quickdb/activity",
            },
        ];
    },
};

export default nextConfig;
