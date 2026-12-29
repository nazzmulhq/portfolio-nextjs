import { GoogleAnalytics } from "@next/third-parties/google";
import BackToTop from "@src/components/BackToTop";
import ScrollReveal from "@src/components/ScrollReveal";
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    maximumScale: 5,
    themeColor: [
        { media: "(prefers-color-scheme: dark)", color: "#07080d" },
        { media: "(prefers-color-scheme: light)", color: "#f4f6fa" },
    ],
};

// Analytics ships in production builds only — `next dev` would otherwise report
// every local page view as real traffic. This is a build-time constant, so the
// GA script is dropped from the dev bundle rather than merely skipped at runtime.
const GA_ID = process.env.NODE_ENV === "production" ? "G-X18XQGB0NX" : null;

// Runs before paint: applies saved theme (no flash) and arms the reveal
// system so elements start hidden before the observer animates them in.
const themeInit = `(function(){try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}document.documentElement.classList.add('js-reveal');})();`;

export const metadata: Metadata = {
    metadataBase: new URL("https://bynazmul.com"),
    applicationName: "Nazmul Haque Portfolio",
    generator: "Next.js",
    referrer: "origin-when-cross-origin",
    category: "technology",
    classification: "Senior Software Engineer Portfolio",
    publisher: "Nazmul Haque",
    title: {
        default: "Nazmul Haque | Senior Software Engineer",
        template: "%s | Nazmul Haque",
    },
    description:
        "Portfolio of Nazmul Haque, a Senior Software Engineer specializing in Next.js, NestJS, React, and full-stack enterprise development.",
    keywords: [
        "Nazmul Haque",
        "Software Engineer",
        "Senior Software Engineer",
        "Full Stack Developer",
        "Next.js",
        "NestJS",
        "React",
        "TypeScript",
        "Dhaka",
        "Bangladesh",
        "Web Developer",
        "Software Architect",
        "Enterprise ERP",
    ],
    authors: [{ name: "Nazmul Haque", url: "https://bynazmul.com" }],
    creator: "Nazmul Haque",
    alternates: {
        canonical: "/",
    },
    icons: {
        icon: {
            type: "image/png",
            url: "/images/person.png",
            sizes: "192x192",
        },
        shortcut: {
            type: "image/png",
            url: "/images/person.png",
            sizes: "192x192",
        },
        apple: {
            type: "image/png",
            url: "/images/person.png",
            sizes: "192x192",
        },
    },
    other: {
        "google-adsense-account": "ca-pub-2465812271979520",
    },
    verification: {
        google: "google-site-verification-placeholder",
    },
    openGraph: {
        title: "Nazmul Haque | Senior Software Engineer",
        description:
            "Explore the portfolio and projects of Nazmul Haque, a Senior Software Engineer building robust full-stack solutions.",
        url: "/",
        siteName: "Nazmul Haque Portfolio",
        images: [
            {
                url: "/images/person.png",
                width: 800,
                height: 800,
                alt: "Nazmul Haque - Senior Software Engineer",
            },
        ],
        locale: "en_US",
        type: "website",
    },
    twitter: {
        card: "summary_large_image",
        title: "Nazmul Haque | Senior Software Engineer",
        description:
            "Explore the portfolio and projects of Nazmul Haque, a Senior Software Engineer.",
        images: ["/images/person.png"],
    },
    robots: {
        index: true,
        follow: true,
        googleBot: {
            index: true,
            follow: true,
            "max-video-preview": -1,
            "max-image-preview": "large",
            "max-snippet": -1,
        },
    },
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" suppressHydrationWarning>
            <head suppressHydrationWarning>
                <script dangerouslySetInnerHTML={{ __html: themeInit }} />
                <script
                    async
                    src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2465812271979520"
                    crossOrigin="anonymous"
                />
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link
                    rel="preconnect"
                    href="https://fonts.gstatic.com"
                    crossOrigin="anonymous"
                />
                {/* This is the App Router root layout, so the fonts load on every page
                    (the rule only knows the Pages Router's _document). */}
                {/* eslint-disable-next-line @next/next/no-page-custom-font */}
                <link
                    href="https://fonts.googleapis.com/css2?family=Archivo:wght@600..900&family=Geist:wght@100..900&family=IBM+Plex+Mono:wght@400;500;600&family=Space+Grotesk:wght@300..700&display=swap"
                    rel="stylesheet"
                />
            </head>
            <body
                className="antialiased overflow-x-hidden"
                suppressHydrationWarning
            >
                <div aria-hidden className="scroll-progress" />
                <ScrollReveal />
                {children}
                <BackToTop />
            </body>
            {GA_ID && <GoogleAnalytics gaId={GA_ID} />}
        </html>
    );
}
