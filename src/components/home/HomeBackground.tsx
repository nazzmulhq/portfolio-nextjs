"use client";

import { useEffect, useRef } from "react";

interface RGB {
    r: number;
    g: number;
    b: number;
}

interface Palette {
    isLight: boolean;
    accent: RGB;
    accent2: RGB;
    python: RGB;
    hot: RGB;
}

interface RibbonConfig {
    yRatio: number;
    amplitude: number;
    freq1: number;
    freq2: number;
    speed1: number;
    speed2: number;
    phase: number;
    thickness: number;
    parallax: number;
    kind: "accent" | "accent2" | "python" | "hot";
    fillAlpha: number;
    crestAlpha: number;
}

interface BokehMote {
    x: number;
    y: number;
    radius: number;
    vy: number;
    swayAmp: number;
    swaySpeed: number;
    phase: number;
    depth: number;
    kind: "accent" | "accent2" | "python" | "hot";
}

const RIBBONS: RibbonConfig[] = [
    {
        yRatio: 0.24,
        amplitude: 56,
        freq1: 0.0021,
        freq2: 0.0044,
        speed1: 0.42,
        speed2: -0.26,
        phase: 0.4,
        thickness: 170,
        parallax: 0.08,
        kind: "accent",
        fillAlpha: 0.14,
        crestAlpha: 0.42,
    },
    {
        yRatio: 0.46,
        amplitude: 68,
        freq1: 0.0017,
        freq2: 0.0038,
        speed1: -0.34,
        speed2: 0.29,
        phase: 2.1,
        thickness: 210,
        parallax: 0.12,
        kind: "python",
        fillAlpha: 0.13,
        crestAlpha: 0.36,
    },
    {
        yRatio: 0.68,
        amplitude: 52,
        freq1: 0.0024,
        freq2: 0.0051,
        speed1: 0.38,
        speed2: 0.21,
        phase: 4.0,
        thickness: 165,
        parallax: 0.06,
        kind: "accent2",
        fillAlpha: 0.11,
        crestAlpha: 0.32,
    },
    {
        yRatio: 0.84,
        amplitude: 44,
        freq1: 0.0019,
        freq2: 0.0036,
        speed1: -0.28,
        speed2: -0.22,
        phase: 5.2,
        thickness: 150,
        parallax: 0.1,
        kind: "hot",
        fillAlpha: 0.085,
        crestAlpha: 0.24,
    },
];

function parseColor(raw: string, fallback: RGB): RGB {
    const value = raw.trim();
    if (value.startsWith("#")) {
        const hex = value.slice(1);
        if (hex.length === 3) {
            return {
                r: parseInt(hex[0] + hex[0], 16),
                g: parseInt(hex[1] + hex[1], 16),
                b: parseInt(hex[2] + hex[2], 16),
            };
        }
        if (hex.length === 6) {
            return {
                r: parseInt(hex.slice(0, 2), 16),
                g: parseInt(hex.slice(2, 4), 16),
                b: parseInt(hex.slice(4, 6), 16),
            };
        }
    }
    const rgbMatch = value.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (rgbMatch) {
        return {
            r: Number(rgbMatch[1]),
            g: Number(rgbMatch[2]),
            b: Number(rgbMatch[3]),
        };
    }
    return fallback;
}

function readPalette(): Palette {
    const root = document.documentElement;
    const attr = root.getAttribute("data-theme");
    const prefersLight = window.matchMedia(
        "(prefers-color-scheme: light)",
    ).matches;
    const isLight = attr === "light" || (attr !== "dark" && prefersLight);
    const styles = getComputedStyle(root);

    return {
        isLight,
        accent: parseColor(
            styles.getPropertyValue("--accent"),
            isLight ? { r: 5, g: 107, b: 79 } : { r: 63, g: 221, b: 159 },
        ),
        accent2: parseColor(
            styles.getPropertyValue("--accent-2"),
            isLight ? { r: 15, g: 118, b: 110 } : { r: 127, g: 240, b: 196 },
        ),
        python: parseColor(
            styles.getPropertyValue("--python"),
            { r: 55, g: 118, b: 171 },
        ),
        hot: parseColor(
            styles.getPropertyValue("--hot"),
            isLight ? { r: 212, g: 68, b: 10 } : { r: 255, g: 122, b: 61 },
        ),
    };
}

function rgba(c: RGB, a: number): string {
    return `rgba(${c.r}, ${c.g}, ${c.b}, ${a})`;
}

/**
 * Flowing Aurora Silk Waves + Soft Floating Bokeh Motes for the home page:
 *  - Four layered translucent harmonic wave ribbons drifting smoothly with scroll & cursor influence
 *  - Soft independent depth-blurred bokeh light motes floating gently upward
 *  - No net/mesh lines, no scanline sweeps
 *  - SSR-safe empty canvas, live dark/light theme sync, tab-visibility pause, reduced-motion safe
 */
export default function HomeBackground() {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return undefined;
        const ctx = canvas.getContext("2d");
        if (!ctx) return undefined;

        const reducedMotionQuery = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        );
        const colorSchemeQuery = window.matchMedia(
            "(prefers-color-scheme: light)",
        );
        const finePointer = window.matchMedia("(pointer: fine)").matches;

        let width = window.innerWidth;
        let height = window.innerHeight;
        let palette = readPalette();
        let motes: BokehMote[] = [];

        let scrollY = window.scrollY;
        let smoothScrollY = scrollY;

        const pointer = {
            targetX: 0.5,
            targetY: 0.5,
            x: 0.5,
            y: 0.5,
            active: false,
            energy: 0,
        };

        const colorFor = (kind: RibbonConfig["kind"]): RGB => {
            if (kind === "accent2") return palette.accent2;
            if (kind === "python") return palette.python;
            if (kind === "hot") return palette.hot;
            return palette.accent;
        };

        const populateMotes = () => {
            const isSmall = width < 640;
            const count = Math.max(
                isSmall ? 18 : 28,
                Math.min(isSmall ? 26 : 44, Math.round((width * height) / 36000)),
            );
            const kinds: BokehMote["kind"][] = [
                "accent",
                "accent",
                "accent2",
                "python",
                "hot",
            ];
            motes = Array.from({ length: count }, (_, i) => {
                const depth = 0.35 + Math.random() * 0.65;
                return {
                    x: Math.random() * width,
                    y: Math.random() * height,
                    radius: (2.2 + Math.random() * 5.2) * depth,
                    vy: (6 + Math.random() * 14) * depth,
                    swayAmp: 12 + Math.random() * 26,
                    swaySpeed: 0.35 + Math.random() * 0.55,
                    phase: (i * 1.17) % (Math.PI * 2),
                    depth,
                    kind: kinds[i % kinds.length],
                };
            });
        };

        const resize = () => {
            width = window.innerWidth;
            height = window.innerHeight;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            populateMotes();
        };

        const drawFrame = (dt: number, elapsed: number, animate: boolean) => {
            ctx.clearRect(0, 0, width, height);

            const isLight = palette.isLight;
            const themeGain = isLight ? 0.62 : 1.0;

            if (animate) {
                smoothScrollY +=
                    (scrollY - smoothScrollY) * Math.min(1, dt * 6);
                const ease = Math.min(1, dt * 5);
                pointer.x += (pointer.targetX - pointer.x) * ease;
                pointer.y += (pointer.targetY - pointer.y) * ease;
                const targetEnergy = pointer.active ? 1 : 0;
                pointer.energy += (targetEnergy - pointer.energy) * ease;
            }

            const px = pointer.x * width;
            const py = pointer.y * height;

            // 1. Subtle warm/cool ambient cursor halo (no crosshairs, no net)
            if (finePointer && pointer.energy > 0.02) {
                const haloR = Math.min(width, height) * 0.36;
                const grad = ctx.createRadialGradient(px, py, 0, px, py, haloR);
                grad.addColorStop(
                    0,
                    rgba(
                        palette.accent,
                        (isLight ? 0.065 : 0.095) * pointer.energy,
                    ),
                );
                grad.addColorStop(
                    0.5,
                    rgba(
                        palette.python,
                        (isLight ? 0.03 : 0.045) * pointer.energy,
                    ),
                );
                grad.addColorStop(1, rgba(palette.accent, 0));
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(px, py, haloR, 0, Math.PI * 2);
                ctx.fill();
            }

            // 2. Flowing layered aurora silk ribbons
            const step = width < 640 ? 28 : 24;
            const cols = Math.ceil(width / step) + 2;
            const scrollPhase = smoothScrollY * 0.0014;
            const isSmall = width < 640;

            for (let r = 0; r < RIBBONS.length; r++) {
                const cfg = RIBBONS[r];
                const color = colorFor(cfg.kind);
                const amp = cfg.amplitude * (isSmall ? 0.68 : 1);
                const thick = cfg.thickness * (isSmall ? 0.72 : 1);
                const baseY =
                    height * cfg.yRatio +
                    Math.sin(scrollPhase * (1 + r * 0.3) + cfg.phase) *
                        (38 * cfg.parallax * 10);

                const ptsX = new Float32Array(cols);
                const ptsY = new Float32Array(cols);
                let minY = height;
                let maxY = 0;

                for (let i = 0; i < cols; i++) {
                    const x = (i - 0.5) * step;
                    const wave1 = Math.sin(
                        x * cfg.freq1 +
                            elapsed * cfg.speed1 +
                            cfg.phase +
                            scrollPhase * (1.2 + r * 0.25),
                    );
                    const wave2 = Math.cos(
                        x * cfg.freq2 +
                            elapsed * cfg.speed2 -
                            cfg.phase * 0.7,
                    );
                    let y = baseY + wave1 * amp + wave2 * (amp * 0.42);

                    // Gentle silk-in-water swell near desktop pointer
                    if (finePointer && pointer.energy > 0.02) {
                        const dx = x - px;
                        const dy = y - py;
                        const distSq = dx * dx + dy * dy;
                        const influenceR = 260;
                        if (distSq < influenceR * influenceR) {
                            const falloff =
                                1 - Math.sqrt(distSq) / influenceR;
                            y +=
                                (dy >= 0 ? 1 : -1) *
                                falloff *
                                falloff *
                                28 *
                                pointer.energy;
                        }
                    }

                    ptsX[i] = x;
                    ptsY[i] = y;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }

                // Translucent silk curtain fill underneath the crest
                const fillGrad = ctx.createLinearGradient(
                    0,
                    minY - 12,
                    0,
                    maxY + thick,
                );
                fillGrad.addColorStop(
                    0,
                    rgba(color, cfg.fillAlpha * themeGain),
                );
                fillGrad.addColorStop(
                    0.48,
                    rgba(color, cfg.fillAlpha * 0.45 * themeGain),
                );
                fillGrad.addColorStop(1, rgba(color, 0));

                ctx.beginPath();
                ctx.moveTo(ptsX[0], ptsY[0]);
                for (let i = 1; i < cols - 1; i++) {
                    const midX = (ptsX[i] + ptsX[i + 1]) * 0.5;
                    const midY = (ptsY[i] + ptsY[i + 1]) * 0.5;
                    ctx.quadraticCurveTo(ptsX[i], ptsY[i], midX, midY);
                }
                ctx.lineTo(ptsX[cols - 1], ptsY[cols - 1]);
                ctx.lineTo(ptsX[cols - 1], maxY + thick);
                ctx.lineTo(ptsX[0], maxY + thick);
                ctx.closePath();
                ctx.fillStyle = fillGrad;
                ctx.fill();

                // Soft glowing ribbon edge (wide bloom + crisp hairline crest)
                const crestGrad = ctx.createLinearGradient(0, 0, width, 0);
                crestGrad.addColorStop(0, rgba(color, 0));
                crestGrad.addColorStop(
                    0.18,
                    rgba(color, cfg.crestAlpha * themeGain),
                );
                crestGrad.addColorStop(
                    0.5,
                    rgba(
                        color,
                        Math.min(0.85, cfg.crestAlpha * 1.25) * themeGain,
                    ),
                );
                crestGrad.addColorStop(
                    0.82,
                    rgba(color, cfg.crestAlpha * themeGain),
                );
                crestGrad.addColorStop(1, rgba(color, 0));

                ctx.beginPath();
                ctx.moveTo(ptsX[0], ptsY[0]);
                for (let i = 1; i < cols - 1; i++) {
                    const midX = (ptsX[i] + ptsX[i + 1]) * 0.5;
                    const midY = (ptsY[i] + ptsY[i + 1]) * 0.5;
                    ctx.quadraticCurveTo(ptsX[i], ptsY[i], midX, midY);
                }
                ctx.lineTo(ptsX[cols - 1], ptsY[cols - 1]);

                ctx.strokeStyle = rgba(color, cfg.crestAlpha * 0.24 * themeGain);
                ctx.lineWidth = 6;
                ctx.stroke();

                ctx.strokeStyle = crestGrad;
                ctx.lineWidth = 1.35;
                ctx.stroke();
            }

            // 3. Soft independent bokeh light motes drifting gently upward
            const pad = 28;
            const spanY = height + pad * 2;
            for (let i = 0; i < motes.length; i++) {
                const m = motes[i];
                if (animate) {
                    m.y -= m.vy * dt;
                    if (m.y < -pad) {
                        m.y = height + pad;
                        m.x = Math.random() * width;
                    }
                }
                const swayX =
                    m.x +
                    Math.sin(elapsed * m.swaySpeed + m.phase) * m.swayAmp;
                const parallaxY = smoothScrollY * 0.12 * m.depth;
                const drawY =
                    (((m.y - parallaxY + pad) % spanY) + spanY) % spanY - pad;

                const twinkle = animate
                    ? 0.55 + 0.45 * Math.sin(elapsed * 1.3 + m.phase * 2)
                    : 0.78;
                const color = colorFor(m.kind);
                const outerR = m.radius * 3.4;

                const bokeh = ctx.createRadialGradient(
                    swayX,
                    drawY,
                    0,
                    swayX,
                    drawY,
                    outerR,
                );
                bokeh.addColorStop(
                    0,
                    rgba(color, twinkle * 0.52 * m.depth * themeGain),
                );
                bokeh.addColorStop(
                    0.42,
                    rgba(color, twinkle * 0.18 * m.depth * themeGain),
                );
                bokeh.addColorStop(1, rgba(color, 0));

                ctx.fillStyle = bokeh;
                ctx.beginPath();
                ctx.arc(swayX, drawY, outerR, 0, Math.PI * 2);
                ctx.fill();
            }
        };

        resize();

        let rafId = 0;
        let lastTime = performance.now();
        const startTime = lastTime;

        const stopLoop = () => {
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
            }
        };

        const tick = (now: number) => {
            const dt = Math.min((now - lastTime) / 1000, 0.05);
            lastTime = now;
            drawFrame(dt, (now - startTime) / 1000, true);
            rafId = requestAnimationFrame(tick);
        };

        const startOrStatic = () => {
            stopLoop();
            if (reducedMotionQuery.matches) {
                drawFrame(0, 0, false);
                return;
            }
            if (!document.hidden) {
                lastTime = performance.now();
                rafId = requestAnimationFrame(tick);
            }
        };

        startOrStatic();

        const onResize = () => {
            resize();
            if (reducedMotionQuery.matches) drawFrame(0, 0, false);
        };

        const onScroll = () => {
            scrollY = window.scrollY;
        };

        const onPointerMove = (e: PointerEvent) => {
            pointer.targetX = e.clientX / Math.max(1, width);
            pointer.targetY = e.clientY / Math.max(1, height);
            pointer.active = true;
        };

        const onPointerLeave = () => {
            pointer.active = false;
        };

        const onVisibility = () => {
            if (document.hidden) {
                stopLoop();
            } else {
                startOrStatic();
            }
        };

        const onThemeUpdate = () => {
            palette = readPalette();
            if (reducedMotionQuery.matches) drawFrame(0, 0, false);
        };

        const observer = new MutationObserver(onThemeUpdate);
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme"],
        });

        window.addEventListener("resize", onResize, { passive: true });
        window.addEventListener("scroll", onScroll, { passive: true });
        document.addEventListener("visibilitychange", onVisibility);
        reducedMotionQuery.addEventListener("change", startOrStatic);
        colorSchemeQuery.addEventListener("change", onThemeUpdate);
        if (finePointer) {
            window.addEventListener("pointermove", onPointerMove, {
                passive: true,
            });
            document.addEventListener("pointerleave", onPointerLeave);
        }

        return () => {
            stopLoop();
            observer.disconnect();
            window.removeEventListener("resize", onResize);
            window.removeEventListener("scroll", onScroll);
            document.removeEventListener("visibilitychange", onVisibility);
            reducedMotionQuery.removeEventListener("change", startOrStatic);
            colorSchemeQuery.removeEventListener("change", onThemeUpdate);
            if (finePointer) {
                window.removeEventListener("pointermove", onPointerMove);
                document.removeEventListener("pointerleave", onPointerLeave);
            }
        };
    }, []);

    return (
        <canvas
            aria-hidden="true"
            className="home-atmosphere-canvas"
            ref={canvasRef}
        />
    );
}
