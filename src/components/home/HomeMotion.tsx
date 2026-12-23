"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ReactNode, useRef } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Owns every animation on the home page so the sections themselves can stay
 * Server Components. Elements opt in with data attributes:
 *
 *   [data-hero-line]    name lines, slid up out of a .line-mask
 *   [data-hero]         hero copy, staggered in after the name
 *   [data-hero-window]  the code editor, last into the hero
 *   [data-heading]      section headings (label / title / lede)
 *   [data-reveal]       blocks revealed each time they scroll into view
 *   [data-pkg]          rows of the Python package list, "installed" in turn
 *   [data-timeline]     experience rail, filled by scroll position
 *
 * The hero starts hidden in CSS (see `.js-reveal [data-motion]` in globals.css)
 * so the static HTML never flashes before this runs.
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

            mm.add("(prefers-reduced-motion: reduce)", () => {
                gsap.set(
                    q(
                        "[data-hero], [data-hero-line], [data-hero-window], [data-reveal], [data-heading-label], [data-heading-title], [data-heading-lede]",
                    ),
                    { autoAlpha: 1, clearProps: "transform" },
                );
                q("[data-timeline-item]").forEach(el =>
                    el.classList.add("is-on"),
                );
            });

            mm.add("(prefers-reduced-motion: no-preference)", () => {
                const ensureVisibleCallbacks: Array<() => void> = [];

                /* Single exact viewport-overlap trigger: active whenever ANY part of
                   `trigger` is on screen, resets strictly once 100% off-screen. */
                const replayOnScroll = (
                    trigger: Element,
                    tl: gsap.core.Timeline,
                ) => {
                    let isPlaying = false;
                    const play = () => {
                        if (isPlaying) return;
                        isPlaying = true;
                        tl.restart();
                    };
                    const reset = () => {
                        isPlaying = false;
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
                    const ensure = () => {
                        if (isIntersectingViewport(trigger)) play();
                    };
                    ensureVisibleCallbacks.push(ensure);
                    ensure();
                };

                /* ── HERO: replays when scrolled back to the top ── */
                const lines = q("[data-hero-line]");
                const copy = q("[data-hero]");
                const editor = q("[data-hero-window]");
                const heroSection = scope.querySelector("#home");

                const intro = gsap.timeline({ defaults: { ease: "expo.out" } });
                intro
                    .fromTo(
                        lines,
                        { yPercent: 115, autoAlpha: 1 },
                        { yPercent: 0, duration: 1.05, stagger: 0.09 },
                        0.1,
                    )
                    .fromTo(
                        copy,
                        { y: 20, autoAlpha: 0 },
                        {
                            y: 0,
                            autoAlpha: 1,
                            duration: 0.85,
                            stagger: 0.06,
                            ease: "power3.out",
                        },
                        0.28,
                    )
                    .fromTo(
                        editor,
                        { y: 16, autoAlpha: 0 },
                        { y: 0, autoAlpha: 1, duration: 0.7 },
                        0.22,
                    );

                if (heroSection) {
                    let heroLeft = false;
                    ScrollTrigger.create({
                        trigger: heroSection,
                        start: "top bottom",
                        end: "bottom top",
                        onEnterBack: () => {
                            if (!heroLeft) return;
                            heroLeft = false;
                            intro.restart();
                        },
                        onLeave: () => {
                            heroLeft = true;
                            intro.pause(0);
                        },
                    });
                }

                /* ── SECTION HEADINGS ── */
                q("[data-heading]").forEach(header => {
                    const tl = gsap.timeline({
                        paused: true,
                        defaults: { ease: "power3.out" },
                    });
                    const label = header.querySelector("[data-heading-label]");
                    const title = header.querySelector("[data-heading-title]");
                    const lede = header.querySelector("[data-heading-lede]");
                    if (label)
                        tl.fromTo(
                            label,
                            { autoAlpha: 0, x: -12 },
                            { autoAlpha: 1, x: 0, duration: 0.5 },
                            0,
                        );
                    if (title)
                        tl.fromTo(
                            title,
                            { autoAlpha: 0, y: 24 },
                            { autoAlpha: 1, y: 0, duration: 0.75 },
                            0.08,
                        );
                    if (lede)
                        tl.fromTo(
                            lede,
                            { autoAlpha: 0, y: 14 },
                            { autoAlpha: 1, y: 0, duration: 0.65 },
                            0.18,
                        );
                    replayOnScroll(header, tl);
                });

                /* ── BLOCK REVEALS (always visible whenever in viewport; reset only 100% off-screen) ── */
                const reveals = q("[data-reveal]");
                const revealQueue = new Map<Element, number>();
                let flushRaf = 0;

                const flushReveals = () => {
                    flushRaf = 0;
                    if (revealQueue.size === 0) return;
                    const entries = Array.from(revealQueue.entries());
                    revealQueue.clear();
                    entries.forEach(([el, fromY], idx) => {
                        gsap.fromTo(
                            el,
                            { autoAlpha: 0, y: fromY },
                            {
                                autoAlpha: 1,
                                y: 0,
                                duration: 0.68,
                                delay: Math.min(idx * 0.055, 0.25),
                                ease: "power3.out",
                                overwrite: true,
                            },
                        );
                    });
                };

                const scheduleReveal = (el: Element, fromY: number) => {
                    revealQueue.set(el, fromY);
                    if (!flushRaf) {
                        flushRaf = requestAnimationFrame(flushReveals);
                    }
                };

                reveals.forEach(el => {
                    let isShown = false;

                    if (isIntersectingViewport(el)) {
                        isShown = true;
                        gsap.set(el, { autoAlpha: 1, y: 0 });
                    } else {
                        gsap.set(el, { autoAlpha: 0, y: 0 });
                    }

                    const show = (fromY: number) => {
                        if (isShown) return;
                        isShown = true;
                        scheduleReveal(el, fromY);
                    };

                    const hide = () => {
                        isShown = false;
                        revealQueue.delete(el);
                        gsap.killTweensOf(el);
                        gsap.set(el, { autoAlpha: 0, y: 0 });
                    };

                    ScrollTrigger.create({
                        trigger: el,
                        start: "top bottom",
                        end: "bottom top",
                        onEnter: () => show(24),
                        onEnterBack: () => show(-18),
                        onLeave: hide,
                        onLeaveBack: hide,
                        onRefresh: self => {
                            if (self.isActive && !isShown) {
                                isShown = true;
                                revealQueue.delete(el);
                                gsap.set(el, { autoAlpha: 1, y: 0 });
                            }
                        },
                    });

                    ensureVisibleCallbacks.push(() => {
                        if (isIntersectingViewport(el) && !isShown) {
                            show(16);
                        }
                    });
                });

                /* ── PYTHON PACKAGES: installed one by one on every visit ── */
                const pkgCard = scope.querySelector(".skill-card--python");
                if (pkgCard) {
                    const rows = q("[data-pkg]", pkgCard);
                    const checks = q("[data-pkg-check]", pkgCard);
                    const cmd = pkgCard.querySelector("[data-pkg-cmd]");
                    const tl = gsap.timeline({
                        paused: true,
                        defaults: { ease: "power2.out" },
                    });
                    if (cmd)
                        tl.fromTo(
                            cmd,
                            { clipPath: "inset(0 100% 0 0)" },
                            {
                                clipPath: "inset(0 0% 0 0)",
                                duration: 0.65,
                                ease: "steps(32)",
                            },
                            0.15,
                        );
                    tl.fromTo(
                        rows,
                        { autoAlpha: 0, x: -14 },
                        { autoAlpha: 1, x: 0, duration: 0.45, stagger: 0.1 },
                        0.45,
                    );
                    tl.fromTo(
                        checks,
                        { scale: 0, autoAlpha: 0 },
                        {
                            scale: 1,
                            autoAlpha: 1,
                            duration: 0.35,
                            stagger: 0.1,
                            ease: "back.out(2.5)",
                        },
                        0.7,
                    );
                    replayOnScroll(pkgCard, tl);
                }

                /* ── EXPERIENCE RAIL: progress follows the reader ── */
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
                                start: "top 65%",
                                end: "bottom 65%",
                                scrub: 0.4,
                            },
                        },
                    );
                    q("[data-timeline-item]", timeline).forEach(item => {
                        ScrollTrigger.create({
                            trigger: item,
                            start: "top 75%",
                            // Stay lit once passed, rather than switching off as the item leaves the top.
                            endTrigger: timeline,
                            end: "bottom top",
                            toggleClass: { targets: item, className: "is-on" },
                        });
                    });
                }

                const syncVisible = () => {
                    ScrollTrigger.refresh();
                    ensureVisibleCallbacks.forEach(fn => fn());
                };

                // Late-loading fonts and images shift positions; measure again once settled.
                const raf = requestAnimationFrame(syncVisible);
                const onLoad = () => syncVisible();
                window.addEventListener("load", onLoad);

                // A backgrounded tab never ticks; don't leave visible sections half-drawn on return.
                const onVisible = () => {
                    if (!document.hidden) {
                        if (intro.progress() < 1) intro.progress(1);
                        ensureVisibleCallbacks.forEach(fn => fn());
                    }
                };
                document.addEventListener("visibilitychange", onVisible);

                // Delegated liquid-glass cursor spotlight across all home cards (fine pointers only)
                const CARD_SELECTOR =
                    ".hero-ide, .skill-card, .timeline-body, .edu-item, .project, .contact-panel";
                const finePointer = window.matchMedia("(pointer: fine)").matches;
                const onCardPointerMove = (e: PointerEvent) => {
                    const target = e.target as Element | null;
                    const card = target?.closest<HTMLElement>(CARD_SELECTOR);
                    if (!card) return;
                    const rect = card.getBoundingClientRect();
                    card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
                    card.style.setProperty("--my", `${e.clientY - rect.top}px`);
                };
                if (finePointer) {
                    scope.addEventListener("pointermove", onCardPointerMove, {
                        passive: true,
                    });
                }

                return () => {
                    cancelAnimationFrame(raf);
                    if (flushRaf) cancelAnimationFrame(flushRaf);
                    window.removeEventListener("load", onLoad);
                    document.removeEventListener("visibilitychange", onVisible);
                    if (finePointer) {
                        scope.removeEventListener(
                            "pointermove",
                            onCardPointerMove,
                        );
                    }
                };
            });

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
