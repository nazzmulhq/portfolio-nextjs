"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ReactNode, useRef } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

/**
 * Apple.com-inspired scroll choreography for the home page (GSAP + ScrollTrigger).
 *
 * Uses continuous scroll-scrubbed timelines with `clamp(...)` bounds so:
 *  - Every section unfolds smoothly in direct sync with scroll velocity & direction
 *  - Scrolling backward rewinds organically
 *  - Jumping via NavBar, refreshing mid-page, or reaching page bottom on tall
 *    displays ALWAYS lands cleanly at `opacity: 1, scale: 1, y: 0` (never stuck hidden)
 *
 * All section components stay pure Server Components and opt in via data attributes /
 * semantic class names.
 */
const HomeMotion = ({ children }: { children: ReactNode }) => {
    const root = useRef<HTMLDivElement>(null);

    useGSAP(
        () => {
            const scope = root.current;
            if (!scope) return undefined;

            const q = <T extends Element = HTMLElement>(
                sel: string,
                within: Element = scope,
            ) => gsap.utils.toArray<T>(sel, within);

            const isIntersectingViewport = (el: Element) => {
                const rect = el.getBoundingClientRect();
                return rect.bottom > 0 && rect.top < window.innerHeight;
            };

            const mm = gsap.matchMedia();

            /* ── Reduced motion: render everything immediately in resting state ── */
            mm.add("(prefers-reduced-motion: reduce)", () => {
                gsap.set(
                    q(
                        "[data-hero], [data-hero-line], [data-hero-window], [data-reveal], [data-heading-label], [data-heading-title], [data-heading-lede], .hero-ide, .timeline-when, .timeline-impact, .tech-chip, .project-media img",
                    ),
                    { autoAlpha: 1, clearProps: "transform" },
                );
                q("[data-timeline-item]").forEach(el =>
                    el.classList.add("is-on"),
                );
            });

            /* ── Full Apple-style scrubbed scroll choreography (desktop) + fast GPU path (mobile) ── */
            mm.add(
                {
                    noMotionPref: "(prefers-reduced-motion: no-preference)",
                    isDesktop: "(min-width: 1024px)",
                    isMobile: "(max-width: 639px)",
                },
                context => {
                    const { noMotionPref, isDesktop, isMobile } =
                        context.conditions as {
                            noMotionPref: boolean;
                            isDesktop: boolean;
                            isMobile: boolean;
                        };
                    if (!noMotionPref) return undefined;

                    const replayCallbacks: Array<() => void> = [];

                    const replayOnViewport = (
                        trigger: Element,
                        tl: gsap.core.Timeline,
                    ) => {
                        let active = false;
                        const play = () => {
                            if (active) return;
                            active = true;
                            tl.restart();
                        };
                        const reset = () => {
                            active = false;
                            tl.pause(0);
                        };
                        ScrollTrigger.create({
                            trigger,
                            start: "top bottom",
                            end: "bottom top",
                            onEnter: play,
                            onEnterBack: play,
                            onLeave: reset,
                            onLeaveBack: reset,
                            onRefresh: self => {
                                if (self.isActive) play();
                            },
                        });
                        const check = () => {
                            if (isIntersectingViewport(trigger)) play();
                        };
                        replayCallbacks.push(check);
                        check();
                    };

                    /* ── 1. HERO ENTRANCE + APPLE 3D DEPTH-RECEDE ON SCROLL ── */
                    const lines = q("[data-hero-line]");
                    const copy = q("[data-hero]");
                    const editor = q("[data-hero-window]");
                    const heroSection = scope.querySelector("#home");
                    const heroIde = scope.querySelector(".hero-ide");

                    const intro = gsap.timeline({
                        defaults: { ease: "expo.out" },
                    });
                    if (isMobile) {
                        // On phones, hero paints visible immediately for 0ms LCP delay
                        gsap.set([...lines, ...copy, ...editor], {
                            autoAlpha: 1,
                        });
                    } else {
                        intro
                            .fromTo(
                                lines,
                                { yPercent: 115, autoAlpha: 1 },
                                { yPercent: 0, duration: 1.0, stagger: 0.08 },
                                0.08,
                            )
                            .fromTo(
                                copy,
                                { y: 18, autoAlpha: 0 },
                                {
                                    y: 0,
                                    autoAlpha: 1,
                                    duration: 0.8,
                                    stagger: 0.055,
                                    ease: "power3.out",
                                },
                                0.22,
                            )
                            .fromTo(
                                editor,
                                { y: 16, autoAlpha: 0 },
                                { y: 0, autoAlpha: 1, duration: 0.72 },
                                0.18,
                            );
                    }

                    if (heroSection && heroIde && isDesktop) {
                        gsap.fromTo(
                            heroIde,
                            {
                                scale: 1,
                                y: 0,
                                rotationX: 0,
                                autoAlpha: 1,
                                transformPerspective: 1400,
                                transformOrigin: "50% 30%",
                            },
                            {
                                scale: 0.925,
                                y: -30,
                                rotationX: 4.5,
                                autoAlpha: 0.52,
                                ease: "none",
                                immediateRender: false,
                                scrollTrigger: {
                                    trigger: heroSection,
                                    start: "top top",
                                    end: "bottom top",
                                    scrub: 0.65,
                                },
                            },
                        );
                    }

                    /* ── MOBILE / TABLET (<1024px): ultra-lightweight IO reveals (zero scrub overhead on touch) ── */
                    if (!isDesktop) {
                        const mobileTargets = q<HTMLElement>(
                            "[data-heading], .skill-card, .timeline-body, .edu-item, .project, .contact-panel",
                        );
                        q("[data-timeline-item]").forEach(el =>
                            el.classList.add("is-on"),
                        );

                        if (typeof IntersectionObserver !== "undefined") {
                            const io = new IntersectionObserver(
                                entries => {
                                    entries.forEach(entry => {
                                        if (!entry.isIntersecting) return;
                                        const el = entry.target as HTMLElement;
                                        io.unobserve(el);
                                        gsap.fromTo(
                                            el,
                                            { y: 18, autoAlpha: 0.45 },
                                            {
                                                y: 0,
                                                autoAlpha: 1,
                                                duration: 0.45,
                                                ease: "power2.out",
                                                clearProps: "transform",
                                            },
                                        );
                                    });
                                },
                                { threshold: 0.05, rootMargin: "0px 0px -4% 0px" },
                            );

                            mobileTargets.forEach(el => {
                                if (!isIntersectingViewport(el)) {
                                    io.observe(el);
                                }
                            });

                            return () => {
                                io.disconnect();
                            };
                        }

                        return undefined;
                    }

                    /* ── 2. APPLE KEYNOTE SCRUBBED SECTION HEADINGS (desktop) ── */
                    q("[data-heading]").forEach(header => {
                        const label = header.querySelector(
                            "[data-heading-label]",
                        );
                        const title = header.querySelector(
                            "[data-heading-title]",
                        );
                        const lede = header.querySelector(
                            "[data-heading-lede]",
                        );

                        const tl = gsap.timeline({
                            scrollTrigger: {
                                trigger: header,
                                start: "clamp(top 95%)",
                                end: "clamp(top 56%)",
                                scrub: 0.55,
                            },
                        });

                        if (label) {
                            tl.fromTo(
                                label,
                                { x: -24, autoAlpha: 0 },
                                {
                                    x: 0,
                                    autoAlpha: 1,
                                    duration: 0.45,
                                    ease: "power2.out",
                                },
                                0,
                            );
                        }
                        if (title) {
                            tl.fromTo(
                                title,
                                {
                                    y: isDesktop ? 44 : 28,
                                    scale: 0.935,
                                    autoAlpha: 0.06,
                                    transformOrigin: "0% 100%",
                                },
                                {
                                    y: 0,
                                    scale: 1,
                                    autoAlpha: 1,
                                    duration: 0.75,
                                    ease: "power3.out",
                                },
                                0.06,
                            );
                        }
                        if (lede) {
                            tl.fromTo(
                                lede,
                                { y: isDesktop ? 28 : 18, autoAlpha: 0 },
                                {
                                    y: 0,
                                    autoAlpha: 1,
                                    duration: 0.65,
                                    ease: "power2.out",
                                },
                                0.22,
                            );
                        }
                    });

                    /* ── 3. SKILLS BENTO GRID — 3D SCRUBBED LIFT + CHIP RIPPLE + PIP INSTALL ── */
                    const skillCards = q(".skill-card");
                    skillCards.forEach((card, idx) => {
                        const colStagger = isDesktop ? (idx % 3) * 3 : 0;
                        gsap.fromTo(
                            card,
                            {
                                y: isDesktop ? 56 : 32,
                                scale: 0.94,
                                rotationX: isDesktop ? 5 : 0,
                                autoAlpha: 0.06,
                                transformPerspective: 1200,
                                transformOrigin: "50% 0%",
                            },
                            {
                                y: 0,
                                scale: 1,
                                rotationX: 0,
                                autoAlpha: 1,
                                ease: "power3.out",
                                scrollTrigger: {
                                    trigger: card,
                                    start: `clamp(top ${96 - colStagger}%)`,
                                    end: `clamp(top ${64 - colStagger}%)`,
                                    scrub: 0.6,
                                },
                            },
                        );

                        // Non-Python skill cards: ripple tech chips in on every viewport entry
                        if (!card.classList.contains("skill-card--python")) {
                            const chips = q(".tech-chip", card);
                            if (chips.length > 0) {
                                const chipTl = gsap.timeline({ paused: true });
                                chipTl.fromTo(
                                    chips,
                                    { scale: 0.88, y: 12, autoAlpha: 0 },
                                    {
                                        scale: 1,
                                        y: 0,
                                        autoAlpha: 1,
                                        duration: 0.42,
                                        stagger: 0.032,
                                        ease: "back.out(1.6)",
                                    },
                                );
                                replayOnViewport(card, chipTl);
                            }
                        }
                    });

                    /* ── PYTHON PACKAGES: typewriter install + staggered checks on every visit ── */
                    const pkgCard = scope.querySelector(".skill-card--python");
                    if (pkgCard) {
                        const rows = q("[data-pkg]", pkgCard);
                        const checks = q("[data-pkg-check]", pkgCard);
                        const cmd = pkgCard.querySelector("[data-pkg-cmd]");
                        const tl = gsap.timeline({
                            paused: true,
                            defaults: { ease: "power2.out" },
                        });
                        if (cmd) {
                            tl.fromTo(
                                cmd,
                                { clipPath: "inset(0 100% 0 0)" },
                                {
                                    clipPath: "inset(0 0% 0 0)",
                                    duration: 0.65,
                                    ease: "steps(32)",
                                },
                                0.12,
                            );
                        }
                        tl.fromTo(
                            rows,
                            { autoAlpha: 0, x: -16 },
                            {
                                autoAlpha: 1,
                                x: 0,
                                duration: 0.45,
                                stagger: 0.09,
                            },
                            0.42,
                        );
                        tl.fromTo(
                            checks,
                            { scale: 0, autoAlpha: 0 },
                            {
                                scale: 1,
                                autoAlpha: 1,
                                duration: 0.35,
                                stagger: 0.09,
                                ease: "back.out(2.4)",
                            },
                            0.66,
                        );
                        replayOnViewport(pkgCard, tl);
                    }

                    /* ── 4. EXPERIENCE KEYNOTE TIMELINE — RAIL + SCRUBBED CHAPTER CARDS ── */
                    const timeline = scope.querySelector("[data-timeline]");
                    const fill = timeline?.querySelector("[data-timeline-fill]");
                    if (timeline && fill) {
                        gsap.fromTo(
                            fill,
                            { scaleY: 0 },
                            {
                                scaleY: 1,
                                ease: "none",
                                scrollTrigger: {
                                    trigger: timeline,
                                    start: "clamp(top 68%)",
                                    end: "clamp(bottom 62%)",
                                    scrub: 0.35,
                                },
                            },
                        );

                        q("[data-timeline-item]", timeline).forEach(item => {
                            ScrollTrigger.create({
                                trigger: item,
                                start: "top 72%",
                                endTrigger: timeline,
                                end: "bottom top",
                                toggleClass: {
                                    targets: item,
                                    className: "is-on",
                                },
                            });

                            const when = item.querySelector(".timeline-when");
                            const body = item.querySelector(".timeline-body");
                            const impact =
                                item.querySelector(".timeline-impact");

                            if (when) {
                                gsap.fromTo(
                                    when,
                                    {
                                        x: isDesktop ? -28 : -14,
                                        autoAlpha: 0.12,
                                    },
                                    {
                                        x: 0,
                                        autoAlpha: 1,
                                        ease: "power2.out",
                                        scrollTrigger: {
                                            trigger: item,
                                            start: "clamp(top 94%)",
                                            end: "clamp(top 66%)",
                                            scrub: 0.5,
                                        },
                                    },
                                );
                            }

                            if (body) {
                                gsap.fromTo(
                                    body,
                                    {
                                        y: isDesktop ? 52 : 30,
                                        scale: 0.95,
                                        rotationX: isDesktop ? 3.5 : 0,
                                        autoAlpha: 0.08,
                                        transformPerspective: 1200,
                                        transformOrigin: "50% 0%",
                                    },
                                    {
                                        y: 0,
                                        scale: 1,
                                        rotationX: 0,
                                        autoAlpha: 1,
                                        ease: "power3.out",
                                        scrollTrigger: {
                                            trigger: item,
                                            start: "clamp(top 95%)",
                                            end: "clamp(top 62%)",
                                            scrub: 0.6,
                                        },
                                    },
                                );
                            }

                            if (impact) {
                                gsap.fromTo(
                                    impact,
                                    { x: -14, autoAlpha: 0.25 },
                                    {
                                        x: 0,
                                        autoAlpha: 1,
                                        ease: "power2.out",
                                        scrollTrigger: {
                                            trigger: item,
                                            start: "clamp(top 88%)",
                                            end: "clamp(top 58%)",
                                            scrub: 0.55,
                                        },
                                    },
                                );
                            }
                        });
                    }

                    /* ── 5. EDUCATION — SCRUBBED THREE-COLUMN ELEVATION FAN ── */
                    q(".edu-item").forEach((item, idx) => {
                        const offset = isDesktop ? idx * 4 : 0;
                        gsap.fromTo(
                            item,
                            {
                                y: isDesktop ? 56 : 32,
                                scale: 0.93,
                                rotationX: isDesktop ? 5 : 0,
                                autoAlpha: 0.06,
                                transformPerspective: 1200,
                                transformOrigin: "50% 0%",
                            },
                            {
                                y: 0,
                                scale: 1,
                                rotationX: 0,
                                autoAlpha: 1,
                                ease: "power3.out",
                                scrollTrigger: {
                                    trigger: item,
                                    start: `clamp(top ${96 - offset}%)`,
                                    end: `clamp(top ${65 - offset}%)`,
                                    scrub: 0.6,
                                },
                            },
                        );
                    });

                    /* ── 6. WORKS & BLOG SHOWCASES — SCRUBBED LIFT + APPLE CINEMA IMAGE PARALLAX ── */
                    q(".project").forEach((card, idx) => {
                        const isFeatured =
                            card.classList.contains("project--featured");
                        const colOffset =
                            isDesktop && !isFeatured ? (idx % 3) * 3 : 0;

                        gsap.fromTo(
                            card,
                            {
                                y: isDesktop ? 48 : 28,
                                scale: isFeatured ? 0.94 : 0.95,
                                rotationX: isDesktop ? 3.5 : 0,
                                autoAlpha: 0.28,
                                transformPerspective: 1200,
                                transformOrigin: "50% 0%",
                            },
                            {
                                y: 0,
                                scale: 1,
                                rotationX: 0,
                                autoAlpha: 1,
                                ease: "power3.out",
                                scrollTrigger: {
                                    trigger: card,
                                    start: `clamp(top ${96 - colOffset}%)`,
                                    end: `clamp(top ${72 - colOffset}%)`,
                                    scrub: 0.55,
                                },
                            },
                        );

                        // Inner-frame cinema scroll parallax on screenshots & blog covers (desktop only for silky mobile touch scroll)
                        if (isDesktop) {
                            const mediaImg =
                                card.querySelector<HTMLElement>(
                                    ".project-media img",
                                );
                            if (mediaImg) {
                                gsap.fromTo(
                                    mediaImg,
                                    {
                                        scale: 1.13,
                                        yPercent: -5,
                                    },
                                    {
                                        scale: 1.04,
                                        yPercent: 5,
                                        ease: "none",
                                        scrollTrigger: {
                                            trigger: card,
                                            start: "top bottom",
                                            end: "bottom top",
                                            scrub: true,
                                        },
                                    },
                                );
                            }
                        }
                    });

                    /* ── 7. CONTACT FINALE — APPLE STAGE CURTAIN SCALE-UP ── */
                    const contactPanel = scope.querySelector(".contact-panel");
                    if (contactPanel) {
                        gsap.fromTo(
                            contactPanel,
                            {
                                scale: 0.92,
                                y: isDesktop ? 56 : 34,
                                rotationX: isDesktop ? 4 : 0,
                                autoAlpha: 0.08,
                                transformPerspective: 1400,
                                transformOrigin: "50% 20%",
                            },
                            {
                                scale: 1,
                                y: 0,
                                rotationX: 0,
                                autoAlpha: 1,
                                ease: "power3.out",
                                scrollTrigger: {
                                    trigger: contactPanel,
                                    start: "clamp(top 98%)",
                                    end: "clamp(top 70%)",
                                    scrub: 0.65,
                                },
                            },
                        );

                        const contactTitle =
                            contactPanel.querySelector(".contact-title");
                        const contactEmail =
                            contactPanel.querySelector(".contact-email");

                        if (contactTitle) {
                            gsap.fromTo(
                                contactTitle,
                                { y: 28, autoAlpha: 0.2 },
                                {
                                    y: 0,
                                    autoAlpha: 1,
                                    ease: "power2.out",
                                    scrollTrigger: {
                                        trigger: contactPanel,
                                        start: "clamp(top 96%)",
                                        end: "clamp(top 68%)",
                                        scrub: 0.65,
                                    },
                                },
                            );
                        }
                        if (contactEmail) {
                            gsap.fromTo(
                                contactEmail,
                                { y: 34, scale: 0.95, autoAlpha: 0.15 },
                                {
                                    y: 0,
                                    scale: 1,
                                    autoAlpha: 1,
                                    transformOrigin: "0% 50%",
                                    ease: "power3.out",
                                    scrollTrigger: {
                                        trigger: contactPanel,
                                        start: "clamp(top 94%)",
                                        end: "clamp(top 66%)",
                                        scrub: 0.7,
                                    },
                                },
                            );
                        }
                    }

                    /* ── Generic fallback for any other [data-reveal] block ── */
                    const dedicatedSelector =
                        ".skill-card, .timeline-body, .edu-item, .project, .contact-panel";
                    q("[data-reveal]")
                        .filter(el => !el.matches(dedicatedSelector))
                        .forEach(el => {
                            gsap.fromTo(
                                el,
                                { y: 36, scale: 0.96, autoAlpha: 0.08 },
                                {
                                    y: 0,
                                    scale: 1,
                                    autoAlpha: 1,
                                    ease: "power3.out",
                                    scrollTrigger: {
                                        trigger: el,
                                        start: "clamp(top 95%)",
                                        end: "clamp(top 64%)",
                                        scrub: 0.55,
                                    },
                                },
                            );
                        });

                    /* ── Refresh triggers once fonts settle (avoid cascading refreshes) ── */
                    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
                    const scheduleRefresh = () => {
                        if (refreshTimer) clearTimeout(refreshTimer);
                        refreshTimer = setTimeout(() => {
                            ScrollTrigger.refresh();
                            replayCallbacks.forEach(fn => fn());
                        }, 120);
                    };
                    if (document.fonts?.ready) {
                        void document.fonts.ready.then(scheduleRefresh);
                    } else {
                        scheduleRefresh();
                    }

                    const onVisible = () => {
                        if (!document.hidden && intro.progress() < 1) {
                            intro.progress(1);
                        }
                    };
                    document.addEventListener("visibilitychange", onVisible);

                    /* ── Delegated liquid-glass cursor spotlight across all home cards ── */
                    const CARD_SELECTOR =
                        ".hero-ide, .skill-card, .timeline-body, .edu-item, .project, .contact-panel";
                    const finePointer =
                        window.matchMedia("(pointer: fine)").matches;
                    const onCardPointerMove = (e: PointerEvent) => {
                        const target = e.target as Element | null;
                        const card =
                            target?.closest<HTMLElement>(CARD_SELECTOR);
                        if (!card) return;
                        const rect = card.getBoundingClientRect();
                        card.style.setProperty(
                            "--mx",
                            `${e.clientX - rect.left}px`,
                        );
                        card.style.setProperty(
                            "--my",
                            `${e.clientY - rect.top}px`,
                        );
                    };
                    if (finePointer) {
                        scope.addEventListener(
                            "pointermove",
                            onCardPointerMove,
                            { passive: true },
                        );
                    }

                    return () => {
                        if (refreshTimer) clearTimeout(refreshTimer);
                        document.removeEventListener(
                            "visibilitychange",
                            onVisible,
                        );
                        if (finePointer) {
                            scope.removeEventListener(
                                "pointermove",
                                onCardPointerMove,
                            );
                        }
                    };
                },
            );

            return () => mm.revert();
        },
        { scope: root },
    );

    return (
        <div data-motion ref={root}>
            {children}
        </div>
    );
};

export default HomeMotion;
