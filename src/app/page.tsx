import Blog from "@src/components/home/Blog";
import Education from "@src/components/home/Education";
import Experience from "@src/components/home/Experience";
import Home from "@src/components/home/Home";
import HomeBackground from "@src/components/home/HomeBackground";
import HomeMotion from "@src/components/home/HomeMotion";
import { NavBar, NavBarMobile } from "@src/components/home/NavBar";
import RoutePrerender from "@src/components/home/RoutePrerender";
import Skills from "@src/components/home/Skills";
import Works from "@src/components/home/Works";
import ThemeToggle from "@src/components/ThemeToggle";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
    title: {
        absolute: "Nazmul Haque | Full-Stack Engineer (Python & TypeScript)",
    },
    description:
        "Portfolio of Nazmul Haque, a full-stack engineer building Python backends (FastAPI, Django) and TypeScript apps (Next.js, NestJS) — Senior Software Specialist at SSL Wireless.",
    alternates: {
        canonical: "/",
    },
};

export const dynamic = "force-static";

export default function Page() {
    const personSchema = {
        "@context": "https://schema.org",
        "@type": "Person",
        name: "Nazmul Haque",
        url: "https://bynazmul.com",
        image: "https://bynazmul.com/images/person.png",
        sameAs: [
            "https://www.github.com/nazzmulhq",
            "https://www.linkedin.com/in/nazzmulhq/",
        ],
        jobTitle: "Senior Software Specialist",
        worksFor: {
            "@type": "Organization",
            name: "SSL Wireless Ltd.",
        },
        description:
            "Full-stack engineer building Python backends (FastAPI, Django) and TypeScript apps (Next.js, NestJS).",
        gender: "Male",
        knowsLanguage: ["English", "Bengali"],
        nationality: {
            "@type": "Country",
            name: "Bangladesh",
        },
        address: {
            "@type": "PostalAddress",
            addressLocality: "Dhaka",
            addressCountry: "Bangladesh",
        },
        alumniOf: [
            {
                "@type": "EducationalOrganization",
                name: "Daffodil International University",
            },
        ],
        knowsAbout: [
            "JavaScript",
            "TypeScript",
            "Python",
            "React.js",
            "Next.js",
            "NestJS",
            "FastAPI",
            "Django",
            "Pydantic",
            "Docker",
            "Kubernetes",
            "Microservices",
        ],
    };

    const quickdbSchema = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "QuickDB",
        operatingSystem: "Windows, macOS, Linux",
        applicationCategory: "DeveloperApplication",
        description:
            "DataGrip-inspired database manager for VS Code. Browse tables, run SQL/NoSQL queries, and integrate with AI assistants like Cursor/Claude via built-in MCP server.",
        offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
        },
        author: {
            "@type": "Person",
            name: "Nazmul Haque",
        },
    };

    const quickCicdSchema = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "Quick Dockerize Tool",
        operatingSystem: "Windows, macOS, Linux",
        applicationCategory: "DeveloperApplication",
        description:
            "Command-line interface to containerize projects (Docker) and generate CI/CD configuration files (GitHub Actions, Bitbucket, etc.) automatically.",
        offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
        },
        author: {
            "@type": "Person",
            name: "Nazmul Haque",
        },
    };

    const eslintSetupSchema = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "ESLint & Prettier Setup for Next.js",
        operatingSystem: "Windows, macOS, Linux",
        applicationCategory: "DeveloperApplication",
        description:
            "Published npm package for automated ESLint and Prettier configuration in Next.js projects.",
        offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
        },
        author: {
            "@type": "Person",
            name: "Nazmul Haque",
        },
    };

    const quickUiSchema = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "Quick UI Design",
        operatingSystem: "Windows, macOS, Linux",
        applicationCategory: "DeveloperApplication",
        description:
            "Scaffolding tool for rapid web application UI development with Ant Design and Next.js.",
        offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
        },
        author: {
            "@type": "Person",
            name: "Nazmul Haque",
        },
    };

    const jsonLd = [
        personSchema,
        quickdbSchema,
        quickCicdSchema,
        eslintSetupSchema,
        quickUiSchema,
    ];

    return (
        <div className="relative min-h-screen bg-canvas text-fg">
            {/* Background Route Prerender for /quickdb */}
            <RoutePrerender />

            {/* JSON-LD Structured Data */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />

            {/* Atmosphere — real-time WebGL liquid-aurora shader (with CSS aurora fallback) and micro-dot texture. */}
            <div aria-hidden className="home-atmosphere">
                <div className="home-atmosphere-glow" />
                <div className="home-atmosphere-orb home-atmosphere-orb--a" />
                <div className="home-atmosphere-orb home-atmosphere-orb--b" />
                <div className="home-atmosphere-orb home-atmosphere-orb--c" />
                <HomeBackground />
                <div className="home-atmosphere-dots" />
            </div>

            <div className="fixed right-5 top-4 z-50 sm:right-8 sm:top-5">
                <ThemeToggle />
            </div>

            <NavBar />

            <HomeMotion>
                <main className="relative z-10">
                    <Home />
                    <Skills />
                    <Experience />
                    <Education />
                    <Works />
                    <Blog />
                </main>

                <footer
                    className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-32 pt-10 sm:px-8 sm:pb-24 sm:pt-16"
                    id="contact"
                >
                    <div className="contact-panel" data-reveal>
                        <p className="code-comment">
                            <span aria-hidden className="text-faint">
                                #{" "}
                            </span>
                            get in touch
                        </p>

                        <h2 className="display contact-title mt-4 text-fg">
                            Have a Python or{" "}
                            <span className="whitespace-nowrap">
                                full-stack
                            </span>{" "}
                            project in mind?
                        </h2>

                        <p className="mt-5 max-w-xl text-base leading-relaxed text-muted">
                            I&apos;m open to roles and collaborations on Python
                            APIs, enterprise ERP systems and full-stack SaaS.
                            Email is the fastest way to reach me.
                        </p>

                        <a
                            className="contact-email link-wipe"
                            href="mailto:nazmul2018s@gmail.com"
                        >
                            nazmul2018s@gmail.com
                        </a>

                        <div className="mt-8 flex flex-wrap items-center gap-3">
                            <a
                                className="pf-btn pf-btn--primary"
                                href="mailto:nazmul2018s@gmail.com"
                            >
                                Email me
                            </a>
                            <a
                                className="pf-btn pf-btn--line"
                                href="https://www.linkedin.com/in/nazzmulhq/"
                                rel="noopener noreferrer"
                                target="_blank"
                            >
                                LinkedIn
                            </a>
                            <a
                                className="pf-btn pf-btn--line"
                                href="https://github.com/nazzmulhq"
                                rel="noopener noreferrer"
                                target="_blank"
                            >
                                GitHub
                            </a>
                            <Link className="pf-btn pf-btn--line" href="/cv">
                                View CV
                            </Link>
                        </div>

                        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-sm text-muted">
                            <p>Based in Dhaka, Bangladesh</p>
                            <p>© {new Date().getFullYear()} Nazmul Haque</p>
                        </div>
                    </div>
                </footer>
            </HomeMotion>

            <NavBarMobile />
        </div>
    );
}
