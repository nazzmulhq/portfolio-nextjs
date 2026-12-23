"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { usePathname } from "next/navigation";
import { useRef } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Apple-style scroll polish & liquid-glass card spotlight for `/blog` and
 * `/blog/[series]/[[...slug]]`.
 *
 * Readability guarantee: blog headings, card copy, and `.bl-prose` reading text
 * are NEVER hidden at `opacity: 0`. Animations use high visibility floors
 * (`opacity >= 0.72`) and focus on smooth scrubbed elevation, cover-image
 * cinema parallax, and cursor spotlight reflections.
 */
export default function BlogMotion() {
    const pathname = usePathname();
    const anchorRef = useRef<HTMLSpanElement>(null);

    useGSAP(
        () => {
            const scope =
                anchorRef.current?.closest<HTMLElement>(".bl") ??
                document.querySelector<HTMLElement>(".bl");
            if (!scope) return undefined;

            const q = <T extends Element = HTMLElement>(sel: string) =>
                gsap.utils.toArray<T>(sel, scope);

            const mm = gsap.matchMedia();

            mm.add("(prefers-reduced-motion: reduce)", () => {
                gsap.set(
                    q(
                        ".bl-hero, .bl-card, .bl-card-cover img, .bl-post-head, .bl-pager a",
                    ),
                    { opacity: 1, clearProps: "transform" },
                );
            });

            mm.add(
                {
                    noMotionPref: "(prefers-reduced-motion: no-preference)",
                    isDesktop: "(min-width: 1024px)",
                },
                context => {
                    const { noMotionPref, isDesktop } = context.conditions as {
                        noMotionPref: boolean;
                        isDesktop: boolean;
                    };
                    if (!noMotionPref) return undefined;

                    /* ── /blog index: subtle hero recede on scroll ── */
                    const hero = scope.querySelector<HTMLElement>(".bl-hero");
                    if (hero && isDesktop) {
                        gsap.fromTo(
                            hero,
                            {
                                scale: 1,
                                y: 0,
                                opacity: 1,
                                transformPerspective: 1400,
                                transformOrigin: "50% 25%",
                            },
                            {
                                scale: 0.96,
                                y: -18,
                                opacity: 0.82,
                                ease: "none",
                                immediateRender: false,
                                scrollTrigger: {
                                    trigger: hero,
                                    start: "top 12%",
                                    end: "bottom top",
                                    scrub: 0.6,
                                },
                            },
                        );
                    }

                    /* ── /blog index: scrubbed 3D lift + cinema cover parallax (text stays clearly visible) ── */
                    q<HTMLElement>(".bl-card").forEach((card, idx) => {
                        const offset = isDesktop ? (idx % 2) * 3 : 0;
                        gsap.fromTo(
                            card,
                            {
                                y: isDesktop ? 36 : 22,
                                scale: 0.96,
                                rotationX: isDesktop ? 3 : 0,
                                opacity: 0.72,
                                transformPerspective: 1200,
                                transformOrigin: "50% 0%",
                            },
                            {
                                y: 0,
                                scale: 1,
                                rotationX: 0,
                                opacity: 1,
                                ease: "power3.out",
                                scrollTrigger: {
                                    trigger: card,
                                    start: `clamp(top ${98 - offset}%)`,
                                    end: `clamp(top ${72 - offset}%)`,
                                    scrub: 0.55,
                                },
                            },
                        );

                        const img =
                            card.querySelector<HTMLElement>(
                                ".bl-card-cover img",
                            );
                        if (img) {
                            gsap.fromTo(
                                img,
                                { scale: 1.12, yPercent: -4 },
                                {
                                    scale: 1.03,
                                    yPercent: 4,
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
                    });

                    /* ── Article page: crisp header glide & scrubbed pager cards (prose text stays 100% static/visible) ── */
                    const postHead =
                        scope.querySelector<HTMLElement>(".bl-post-head");
                    if (postHead) {
                        gsap.fromTo(
                            postHead,
                            { y: 12, opacity: 0.85 },
                            {
                                y: 0,
                                opacity: 1,
                                duration: 0.45,
                                ease: "power3.out",
                                clearProps: "transform",
                            },
                        );
                    }

                    q<HTMLElement>(".bl-pager a").forEach(link => {
                        gsap.fromTo(
                            link,
                            { y: 24, scale: 0.97, opacity: 0.75 },
                            {
                                y: 0,
                                scale: 1,
                                opacity: 1,
                                ease: "power3.out",
                                scrollTrigger: {
                                    trigger: link,
                                    start: "clamp(top 98%)",
                                    end: "clamp(top 76%)",
                                    scrub: 0.5,
                                },
                            },
                        );
                    });

                    /* ── Refresh after fonts/images settle ── */
                    const raf = requestAnimationFrame(() =>
                        ScrollTrigger.refresh(),
                    );
                    const onLoad = () => ScrollTrigger.refresh();
                    window.addEventListener("load", onLoad);

                    /* ── Delegated liquid-glass cursor spotlight on blog cards ── */
                    const CARD_SELECTOR = ".bl-hero, .bl-card, .bl-pager a";
                    const finePointer =
                        window.matchMedia("(pointer: fine)").matches;
                    const onPointerMove = (e: PointerEvent) => {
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
                        scope.addEventListener("pointermove", onPointerMove, {
                            passive: true,
                        });
                    }

                    return () => {
                        cancelAnimationFrame(raf);
                        window.removeEventListener("load", onLoad);
                        if (finePointer) {
                            scope.removeEventListener(
                                "pointermove",
                                onPointerMove,
                            );
                        }
                    };
                },
            );

            return () => mm.revert();
        },
        { dependencies: [pathname] },
    );

    return <span aria-hidden className="hidden" ref={anchorRef} />;
}
