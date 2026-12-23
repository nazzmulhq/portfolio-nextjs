import Image from "next/image";
import Link from "next/link";
import { FC } from "react";
import CodeWindow from "./CodeWindow";
import info from "./data";
import HeroActions from "./HeroActions";
import { brandStyle, TechGlyph } from "./TechChip";

const HERO_STACK = [
    "Python",
    "FastAPI",
    "Django",
    "TypeScript",
    "Next.js",
    "NestJS",
];

const HERO_INTRO_TOKENS =
    /(FastAPI|Django|NestJS|Microservices|Next\.js)/;

const renderIntroWithTokens = (text: string) =>
    text.split(HERO_INTRO_TOKENS).map((part, i) =>
        HERO_INTRO_TOKENS.test(part) ? (
            <code className="hero-inline-code" key={`${part}-${i}`}>
                {part}
            </code>
        ) : (
            part
        ),
    );

const Home: FC = () => {
    const { me, hero } = info;

    return (
        <section className="hero" id="home">
            <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
                <div className="hero-ide">
                    {/* Unified IDE Window Titlebar */}
                    <div className="hero-ide-titlebar" data-hero>
                        <div className="flex min-w-0 items-center gap-3">
                            <span
                                aria-hidden
                                className="code-dots hero-ide-dots"
                            >
                                <i />
                                <i />
                                <i />
                            </span>
                            <div className="hero-ide-crumbs">
                                <span className="hero-ide-ws">
                                    portfolio-nextjs
                                </span>
                                <span aria-hidden className="text-faint">
                                    /
                                </span>
                                <span className="text-muted">src</span>
                                <span aria-hidden className="text-faint">
                                    /
                                </span>
                                <span className="text-fg font-semibold">
                                    me.tsx
                                </span>
                            </div>
                        </div>

                        <div className="hero-ide-status-pill">
                            <span aria-hidden className="hero-ide-live-dot" />
                            <span>open_to_work: true</span>
                        </div>
                    </div>

                    {/* Unified Two-Pane Workbench: Live Preview ("Me") + Source/Terminal */}
                    <div className="hero-ide-grid">
                        {/* Left Pane: Rendered Profile Output */}
                        <div className="hero-ide-preview">
                            <div className="hero-ide-pane-head" data-hero>
                                <span className="hero-ide-pane-tag">
                                    <span
                                        aria-hidden
                                        className="hero-ide-pane-indicator"
                                    />
                                    PREVIEW · &lt;Hero &#123;...me&#125; /&gt;
                                </span>
                                <span className="hero-ide-route">
                                    Dhaka, BD · UTC+6
                                </span>
                            </div>

                            <div className="hero-ide-preview-body">
                                <div className="hero-profile" data-hero>
                                    <div
                                        className="hero-portrait"
                                        title="Open to new opportunities"
                                    >
                                        <div className="hero-portrait-frame">
                                            <Image
                                                alt={me.name}
                                                fetchPriority="high"
                                                height={480}
                                                priority
                                                sizes="(max-width: 639px) 104px, 144px"
                                                src={me.image}
                                                width={480}
                                            />
                                        </div>
                                        <span
                                            aria-hidden
                                            className="hero-portrait-badge"
                                        >
                                            <span className="hero-portrait-dot" />
                                            Open to work
                                        </span>
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <h1 className="display hero-ide-name text-fg">
                                            <span className="line-mask">
                                                <span
                                                    className="block"
                                                    data-hero-line
                                                >
                                                    Nazmul{" "}
                                                    <span className="hero-ide-name-accent">
                                                        Haque
                                                    </span>
                                                </span>
                                            </span>
                                        </h1>

                                        <p className="mt-1.5 text-[0.88rem] font-medium text-muted">
                                            {hero.position}
                                        </p>

                                        <p className="mt-1.5">
                                            <span className="hero-id-exp">
                                                {`${me.experience.replace(/years/i, "Years")} Experience`}
                                            </span>
                                        </p>

                                        <div className="hero-id-links">
                                            <a
                                                className="hero-id-link"
                                                href={me.github}
                                                rel="noopener noreferrer"
                                                target="_blank"
                                            >
                                                <svg
                                                    aria-hidden
                                                    className="h-3.5 w-3.5"
                                                    fill="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.11.79-.25.79-.55v-2.16c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.07.78 2.15v3.19c0 .31.21.67.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                                                </svg>
                                                @nazzmulhq
                                            </a>
                                            <a
                                                className="hero-id-link"
                                                href={me.linkedin}
                                                rel="noopener noreferrer"
                                                target="_blank"
                                            >
                                                <svg
                                                    aria-hidden
                                                    className="h-3.5 w-3.5"
                                                    fill="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
                                                </svg>
                                                LinkedIn
                                            </a>
                                        </div>
                                    </div>
                                </div>

                                <p
                                    className="mt-4 text-[1.06rem] font-semibold leading-snug text-fg sm:text-[1.15rem]"
                                    data-hero
                                >
                                    {hero.role}
                                </p>
                                <p
                                    className="mt-2.5 max-w-xl text-sm leading-relaxed text-muted sm:text-[0.92rem]"
                                    data-hero
                                >
                                    {renderIntroWithTokens(hero.intro)}
                                </p>

                                {/* Inline Code Stack Strip */}
                                <div className="hero-ide-stack" data-hero>
                                    <span className="hero-ide-stack-key">
                                        stack:
                                    </span>
                                    <div className="hero-ide-stack-list">
                                        {HERO_STACK.map(tech => (
                                            <span
                                                className="hero-ide-stack-pill"
                                                key={tech}
                                                style={brandStyle(
                                                    tech === "NestJS"
                                                        ? "Nest.js"
                                                        : tech,
                                                )}
                                            >
                                                <TechGlyph
                                                    className="h-3.5 w-3.5"
                                                    name={
                                                        tech === "NestJS"
                                                            ? "Nest.js"
                                                            : tech
                                                    }
                                                />
                                                {tech}
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                <div className="mb-5" data-hero>
                                    <HeroActions
                                        className="mt-5"
                                        email={me.email}
                                    />
                                </div>

                                <div className="hero-ide-footer" data-hero>
                                    <div className="hero-ide-footer-col">
                                        <span className="hero-ide-footer-key">
                                            direct_contact
                                        </span>
                                        <a
                                            className="hero-ide-footer-link hero-ide-footer-mono"
                                            href={`tel:${me.phone}`}
                                            title="Call phone"
                                        >
                                            <svg
                                                aria-hidden
                                                className="h-3.5 w-3.5 shrink-0 text-accent"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                viewBox="0 0 24 24"
                                            >
                                                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                                            </svg>
                                            <span>{me.phone}</span>
                                        </a>
                                        <a
                                            className="hero-ide-footer-link hero-ide-footer-mono"
                                            href={`https://wa.me/${me.whatsapp}`}
                                            rel="noopener noreferrer"
                                            target="_blank"
                                            title="Message on WhatsApp"
                                        >
                                            <svg
                                                aria-hidden
                                                className="h-3.5 w-3.5 shrink-0 text-accent"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                viewBox="0 0 24 24"
                                            >
                                                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                                            </svg>
                                            <span>{me.whatsapp}</span>
                                        </a>
                                    </div>

                                    <div className="hero-ide-footer-col">
                                        <span className="hero-ide-footer-key">
                                            live_saas
                                        </span>
                                        <a
                                            className="hero-ide-footer-link"
                                            href="https://zcommerz.com"
                                            rel="noopener noreferrer"
                                            target="_blank"
                                        >
                                            <span>Zcommerz</span>
                                            <span
                                                aria-hidden
                                                className="hero-ide-footer-arrow"
                                            >
                                                ↗
                                            </span>
                                        </a>
                                        <a
                                            className="hero-ide-footer-link"
                                            href="https://lms.sslwireless.com/"
                                            rel="noopener noreferrer"
                                            target="_blank"
                                        >
                                            <span>SSL Wireless LMS</span>
                                            <span
                                                aria-hidden
                                                className="hero-ide-footer-arrow"
                                            >
                                                ↗
                                            </span>
                                        </a>
                                    </div>

                                    <div className="hero-ide-footer-col">
                                        <span className="hero-ide-footer-key">
                                            dev_tools
                                        </span>
                                        <Link
                                            className="hero-ide-footer-link"
                                            href="/quickdb"
                                        >
                                            <span>QuickDB</span>
                                            <span
                                                aria-hidden
                                                className="hero-ide-footer-arrow"
                                            >
                                                →
                                            </span>
                                        </Link>
                                        <Link
                                            className="hero-ide-footer-link"
                                            href="/quick-cicd"
                                        >
                                            <span>quick-cicd</span>
                                            <span
                                                aria-hidden
                                                className="hero-ide-footer-arrow"
                                            >
                                                →
                                            </span>
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Right Pane: Code Editor & Terminal */}
                        <div className="hero-ide-editor" data-hero-window>
                            <CodeWindow embedded />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Home;
