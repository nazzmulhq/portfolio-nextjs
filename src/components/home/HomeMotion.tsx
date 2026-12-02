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

            const mm = gsap.matchMedia();

            mm.add("(prefers-reduced-motion: reduce)", () => {
                gsap.set(
                    q("[data-hero], [data-hero-line], [data-hero-window]"),
                    { autoAlpha: 1 },
                );
                q("[data-timeline-item]").forEach(el =>
                    el.classList.add("is-on"),
                );
            });

            mm.add("(prefers-reduced-motion: no-preference)", () => {
                /* Helper: play on enter/re-enter, reset only once completely off-screen. */
                const replayOnScroll = (
                    trigger: Element,
                    tl: gsap.core.Timeline,
                    playStart = "top 86%",
                    playEnd = "bottom 14%",
                ) => {
                    let canReplay = true;
                    const play = () => {
                        if (!canReplay) return;
                        canReplay = false;
                        tl.restart();
                    };
                    const reset = () => {
                        canReplay = true;
                        tl.pause(0);
                    };
                    ScrollTrigger.create({
                        trigger,
                        start: playStart,
                        end: playEnd,
                        onEnter: play,
                        onEnterBack: play,
                    });
                    ScrollTrigger.create({
                        trigger,
                        start: "top bottom",
                        end: "bottom top",
                        onLeave: reset,
                        onLeaveBack: reset,
                    });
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
                        {
                            y: 16,
                            autoAlpha: 0,
                        },
                        { y: 0, autoAlpha: 1, duration: 0.7 },
                        0.22,
                    );

                if (heroSection) {
                    let heroLeft = false;
                    ScrollTrigger.create({
                        trigger: heroSection,
                        start: "top bottom",
                        end: "bottom 18%",
                        onEnterBack: () => {
                            if (!heroLeft) return;
                            heroLeft = false;
                            intro.restart();
                        },
                    });
                    ScrollTrigger.create({
                        trigger: heroSection,
                        start: "top bottom",
                        end: "bottom top",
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
                            { autoAlpha: 0, y: 28 },
                            { autoAlpha: 1, y: 0, duration: 0.8 },
                            0.08,
                        );
                    if (lede)
                        tl.fromTo(
                            lede,
                            { autoAlpha: 0, y: 16 },
                            { autoAlpha: 1, y: 0, duration: 0.7 },
                            0.2,
                        );
                    replayOnScroll(header, tl, "top 88%", "bottom 12%");
                });

                /* ── BLOCK REVEALS (replay on scroll down and back up) ── */
                const reveals = q("[data-reveal]");
                gsap.set(reveals, { autoAlpha: 0, y: 28 });
                ScrollTrigger.batch(reveals, {
                    start: "top 92%",
                    end: "bottom 4%",
                    onEnter: batch =>
                        gsap.to(batch, {
                            autoAlpha: 1,
                            y: 0,
                            duration: 0.75,
                            stagger: 0.08,
                            ease: "power3.out",
                            overwrite: true,
                        }),
                    onEnterBack: batch =>
                        gsap.to(batch, {
                            autoAlpha: 1,
                            y: 0,
                            duration: 0.75,
                            stagger: 0.08,
                            ease: "power3.out",
                            overwrite: true,
                        }),
                    onLeave: batch =>
                        gsap.set(batch, {
                            autoAlpha: 0,
                            y: -24,
                            overwrite: true,
                        }),
                    onLeaveBack: batch =>
                        gsap.set(batch, {
                            autoAlpha: 0,
                            y: 28,
                            overwrite: true,
                        }),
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
                    replayOnScroll(pkgCard, tl, "top 85%", "bottom 15%");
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
                                start: "top 60%",
                                end: "bottom 60%",
                                scrub: 0.4,
                            },
                        },
                    );
                    q("[data-timeline-item]", timeline).forEach(item => {
                        ScrollTrigger.create({
                            trigger: item,
                            start: "top 60%",
                            // Stay lit once passed, rather than switching off as the item leaves the top.
                            endTrigger: timeline,
                            end: "bottom top",
                            toggleClass: { targets: item, className: "is-on" },
                        });
                    });
                }

                // Late-loading fonts and images shift positions; measure again once settled.
                const raf = requestAnimationFrame(() =>
                    ScrollTrigger.refresh(),
                );
                const onLoad = () => ScrollTrigger.refresh();
                window.addEventListener("load", onLoad);

                // A backgrounded tab never ticks; don't leave the hero half-drawn on return.
                const onVisible = () => {
                    if (!document.hidden && intro.progress() < 1)
                        intro.progress(1);
                };
                document.addEventListener("visibilitychange", onVisible);

                return () => {
                    cancelAnimationFrame(raf);
                    window.removeEventListener("load", onLoad);
                    document.removeEventListener("visibilitychange", onVisible);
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
