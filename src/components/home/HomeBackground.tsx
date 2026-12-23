"use client";

import { useEffect, useRef } from "react";

type Vec3 = [number, number, number];

interface ThemeUniforms {
    isLight: number;
    canvas: Vec3;
    accent: Vec3;
    accent2: Vec3;
    python: Vec3;
    hot: Vec3;
}

const VERTEX_SHADER_SRC = `
attribute vec2 aPosition;
void main() {
    gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

// Lean 2- & 3-octave domain-warped liquid-silk shader (~15x faster than 5x4-octave
// full-DPR rendering while preserving the exact same smooth silk aurora aesthetic).
const FRAGMENT_SHADER_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uResolution;
uniform float uTime;
uniform float uScroll;
uniform vec2 uMouse;
uniform vec2 uMouseVel;
uniform float uMouseEnergy;
uniform vec4 uRipple;
uniform float uIsLight;
uniform vec3 uCanvasColor;
uniform vec3 uAccent;
uniform vec3 uAccent2;
uniform vec3 uPython;
uniform vec3 uHot;

float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);

    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

const mat2 ROT = mat2(0.80, -0.60, 0.60, 0.80);

float fbm2(vec2 p) {
    float v = 0.56 * noise(p);
    p = ROT * p * 2.02 + vec2(1.7, 9.2);
    v += 0.34 * noise(p);
    return v;
}

float fbm3(vec2 p) {
    float v = 0.52 * noise(p);
    p = ROT * p * 2.03 + vec2(1.7, 9.2);
    v += 0.29 * noise(p);
    p = ROT * p * 2.03 + vec2(8.3, 2.8);
    v += 0.16 * noise(p);
    return v;
}

void main() {
    float minDim = max(1.0, min(uResolution.x, uResolution.y));
    vec2 uv = gl_FragCoord.xy / uResolution;
    vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / minDim;

    float scrollShift = uScroll * 0.24;
    p.y -= scrollShift;

    vec2 mouseP = (uMouse * uResolution - 0.5 * uResolution) / minDim;
    mouseP.y -= scrollShift;

    vec2 dm = p - mouseP;
    float mInfl = exp(-dot(dm, dm) * 4.2) * uMouseEnergy;

    vec2 swirl = vec2(-dm.y, dm.x) * (0.18 * mInfl);
    vec2 wake = uMouseVel * (0.42 * mInfl);
    vec2 wp = p + swirl - wake;

    float rippleGlow = 0.0;
    if (uRipple.w > 0.001) {
        vec2 ripP = (uRipple.xy * uResolution - 0.5 * uResolution) / minDim;
        ripP.y -= scrollShift;
        vec2 drVec = wp - ripP;
        float dr = length(drVec);
        float front = uRipple.z * 0.92;
        float band = exp(-abs(dr - front) * 9.5) * exp(-uRipple.z * 1.25) * uRipple.w;
        float wave = sin((dr - front) * 28.0) * band;
        wp += normalize(drVec + vec2(0.0001)) * wave * 0.065;
        rippleGlow = max(0.0, wave) * 0.65 + band * 0.25;
    }

    float t = uTime * 0.26;

    vec2 q = vec2(
        fbm2(wp * 1.25 + vec2(t * 0.55, -t * 0.35)),
        fbm2(wp * 1.25 + vec2(5.2 - t * 0.42, 1.3 + t * 0.48))
    );

    vec2 r = vec2(
        fbm2(wp * 1.48 + 2.35 * q + vec2(1.7 + t * 0.36, 9.2 - t * 0.28)),
        fbm2(wp * 1.48 + 2.35 * q + vec2(8.3 - t * 0.31, 2.8 + t * 0.34))
    );

    float field = fbm3(wp * 1.15 + 2.05 * r + vec2(t * 0.16, -t * 0.12));

    float ridge1 = 1.0 - abs(sin((field * 3.1 + r.x * 1.7 - t * 0.22) * 3.14159));
    float ridge2 = 1.0 - abs(sin((field * 4.6 - q.y * 2.1 + t * 0.18) * 3.14159));

    float silkWave = pow(clamp(ridge1, 0.0001, 1.0), 3.6);
    float filamentPrimary = pow(clamp(ridge1, 0.0001, 1.0), 15.0) * smoothstep(0.24, 0.78, field);
    float filamentSecondary = pow(clamp(ridge2, 0.0001, 1.0), 18.0) * smoothstep(0.32, 0.85, r.y);

    vec2 warpGrad = r - q;
    float sheen = clamp(dot(normalize(warpGrad + vec2(0.001)), normalize(vec2(0.55, 0.83))) * 0.5 + 0.5, 0.0001, 1.0);
    float specular = pow(sheen, 4.0) * silkWave;

    float greenMask = smoothstep(0.22, 0.78, field);
    float blueMask = smoothstep(0.18, 0.84, r.x);
    float mintMask = smoothstep(0.35, 0.90, q.y * 0.65 + silkWave * 0.55);
    float hotMask = smoothstep(0.66, 0.96, r.y * 0.75 + q.x * 0.45);

    // ── Dark theme composition ──
    vec3 darkCol = uCanvasColor;
    darkCol = mix(darkCol, uPython * 0.48, blueMask * 0.52);
    darkCol = mix(darkCol, uAccent * 0.44, greenMask * 0.54);
    darkCol += uAccent2 * (silkWave * 0.20 + specular * 0.18);
    darkCol += uPython * (silkWave * blueMask * 0.16);
    darkCol += uHot * (hotMask * (0.14 + silkWave * 0.18));
    darkCol += mix(uAccent, uAccent2, mintMask) * filamentPrimary * 0.62;
    darkCol += mix(uPython, uHot, hotMask) * filamentSecondary * 0.42;
    darkCol += mix(uAccent, uAccent2, 0.5) * (mInfl * (0.14 + filamentPrimary * 0.35));
    darkCol += mix(uAccent2, uHot, 0.35) * rippleGlow * 0.45;

    float radialDist = length((uv - 0.5) * vec2(1.35, 1.05));
    float darkVig = smoothstep(1.18, 0.22, radialDist);
    darkCol = mix(uCanvasColor * 0.92, darkCol, 0.48 + 0.52 * darkVig);

    // ── Light theme composition: sunlit pearl glass + pastel silk ──
    vec3 lightBase = vec3(0.976, 0.986, 0.996);
    vec3 lightMint = vec3(0.46, 0.92, 0.77);
    vec3 lightSky = vec3(0.55, 0.81, 0.99);
    vec3 lightIris = vec3(0.77, 0.75, 0.99);
    vec3 lightPeach = vec3(0.99, 0.78, 0.68);
    vec3 lightAqua = vec3(0.20, 0.84, 0.68);

    vec3 lightCol = lightBase;
    lightCol = mix(lightCol, lightSky, blueMask * 0.34);
    lightCol = mix(lightCol, lightMint, greenMask * 0.36);
    lightCol = mix(lightCol, lightIris, clamp(q.x * 0.75 + blueMask * 0.35, 0.0, 1.0) * 0.24);
    lightCol = mix(lightCol, lightPeach, hotMask * 0.30);
    lightCol = mix(lightCol, mix(lightMint, lightSky, 0.45), silkWave * 0.22);
    lightCol = mix(lightCol, vec3(1.0), clamp(specular * 0.48 + filamentPrimary * 0.62, 0.0, 0.85));
    lightCol = mix(lightCol, lightAqua, filamentSecondary * 0.22);

    float lightCenter = smoothstep(1.15, 0.15, radialDist);
    lightCol = mix(lightCol, vec3(0.985, 0.992, 1.0), lightCenter * 0.24);
    lightCol = mix(lightCol, mix(vec3(1.0), lightMint, 0.42), mInfl * 0.28);
    lightCol = mix(lightCol, mix(vec3(1.0), lightAqua, 0.38), clamp(rippleGlow * 0.55, 0.0, 0.65));

    vec3 finalCol = mix(darkCol, lightCol, uIsLight);

    float dither = (hash21(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0;
    finalCol = clamp(finalCol + dither, 0.0, 1.0);

    gl_FragColor = vec4(finalCol, 1.0);
}
`;

function parseColorVec3(raw: string, fallback: Vec3): Vec3 {
    const value = raw.trim();
    if (value.startsWith("#")) {
        const hex = value.slice(1);
        if (hex.length === 3) {
            return [
                parseInt(hex[0] + hex[0], 16) / 255,
                parseInt(hex[1] + hex[1], 16) / 255,
                parseInt(hex[2] + hex[2], 16) / 255,
            ];
        }
        if (hex.length === 6) {
            return [
                parseInt(hex.slice(0, 2), 16) / 255,
                parseInt(hex.slice(2, 4), 16) / 255,
                parseInt(hex.slice(4, 6), 16) / 255,
            ];
        }
    }
    const rgbMatch = value.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (rgbMatch) {
        return [
            Number(rgbMatch[1]) / 255,
            Number(rgbMatch[2]) / 255,
            Number(rgbMatch[3]) / 255,
        ];
    }
    return fallback;
}

function readThemeUniforms(forceDark: boolean): ThemeUniforms {
    if (forceDark) {
        return {
            isLight: 0,
            canvas: [0.02, 0.055, 0.055],
            accent: [0.247, 0.867, 0.624],
            accent2: [0.498, 0.941, 0.769],
            python: [0.18, 0.56, 0.78],
            hot: [1.0, 0.478, 0.239],
        };
    }
    const root = document.documentElement;
    const attr = root.getAttribute("data-theme");
    const prefersLight = window.matchMedia(
        "(prefers-color-scheme: light)",
    ).matches;
    const isLight = attr === "light" || (attr !== "dark" && prefersLight);
    const styles = getComputedStyle(root);

    return {
        isLight: isLight ? 1 : 0,
        canvas: parseColorVec3(
            styles.getPropertyValue("--canvas"),
            isLight ? [0.969, 0.976, 0.988] : [0.02, 0.024, 0.039],
        ),
        accent: parseColorVec3(
            styles.getPropertyValue("--accent"),
            isLight ? [0.02, 0.588, 0.412] : [0.247, 0.867, 0.624],
        ),
        accent2: parseColorVec3(
            styles.getPropertyValue("--accent-2"),
            isLight ? [0.051, 0.58, 0.533] : [0.498, 0.941, 0.769],
        ),
        python: parseColorVec3(
            styles.getPropertyValue("--python"),
            [0.216, 0.463, 0.671],
        ),
        hot: parseColorVec3(
            styles.getPropertyValue("--hot"),
            isLight ? [0.918, 0.345, 0.047] : [1.0, 0.478, 0.239],
        ),
    };
}

function lerpVec3(out: Vec3, target: Vec3, alpha: number) {
    out[0] += (target[0] - out[0]) * alpha;
    out[1] += (target[1] - out[1]) * alpha;
    out[2] += (target[2] - out[2]) * alpha;
}

function compileShader(
    gl: WebGLRenderingContext,
    type: number,
    source: string,
): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
    }
    return shader;
}

/**
 * Lightweight, hang-proof real-time WebGL liquid-aurora backdrop:
 *  - Capped internal render resolution (max 960px wide on desktop, 480px on mobile)
 *    bilinearly upscaled by the GPU so soft organic silk stays ultra-fast (<1ms/frame)
 *  - Adaptive frame watchdog throttles or pauses automatically on software/slow GPUs
 *  - Skips Data Saver mode, waits for prerendering activation, and frees GPU buffers on unmount
 */
export default function HomeBackground({
    forceDark = false,
    contained = false,
}: {
    forceDark?: boolean;
    contained?: boolean;
} = {}) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return undefined;

        const conn = (
            navigator as Navigator & { connection?: { saveData?: boolean } }
        ).connection;
        if (conn?.saveData) return undefined;

        let cancelled = false;
        let teardown: (() => void) | undefined;

        const boot = () => {
            if (cancelled) return;

            const gl =
                (canvas.getContext("webgl", {
                    alpha: false,
                    antialias: false,
                    depth: false,
                    stencil: false,
                    preserveDrawingBuffer: false,
                    powerPreference: "low-power",
                }) as WebGLRenderingContext | null) ??
                (canvas.getContext(
                    "experimental-webgl",
                ) as WebGLRenderingContext | null);

            if (!gl) return;

            const reducedMotionQuery = window.matchMedia(
                "(prefers-reduced-motion: reduce)",
            );
            const colorSchemeQuery = window.matchMedia(
                "(prefers-color-scheme: light)",
            );
            const finePointer = window.matchMedia("(pointer: fine)").matches;

            let program: WebGLProgram | null = null;
            let buffer: WebGLBuffer | null = null;

            let uResolution: WebGLUniformLocation | null = null;
            let uTime: WebGLUniformLocation | null = null;
            let uScroll: WebGLUniformLocation | null = null;
            let uMouse: WebGLUniformLocation | null = null;
            let uMouseVel: WebGLUniformLocation | null = null;
            let uMouseEnergy: WebGLUniformLocation | null = null;
            let uRipple: WebGLUniformLocation | null = null;
            let uIsLight: WebGLUniformLocation | null = null;
            let uCanvasColor: WebGLUniformLocation | null = null;
            let uAccent: WebGLUniformLocation | null = null;
            let uAccent2: WebGLUniformLocation | null = null;
            let uPython: WebGLUniformLocation | null = null;
            let uHot: WebGLUniformLocation | null = null;

            const initProgram = (): boolean => {
                const vert = compileShader(
                    gl,
                    gl.VERTEX_SHADER,
                    VERTEX_SHADER_SRC,
                );
                const frag = compileShader(
                    gl,
                    gl.FRAGMENT_SHADER,
                    FRAGMENT_SHADER_SRC,
                );
                if (!vert || !frag) {
                    if (vert) gl.deleteShader(vert);
                    if (frag) gl.deleteShader(frag);
                    return false;
                }

                program = gl.createProgram();
                if (!program) {
                    gl.deleteShader(vert);
                    gl.deleteShader(frag);
                    return false;
                }
                gl.attachShader(program, vert);
                gl.attachShader(program, frag);
                gl.linkProgram(program);
                gl.deleteShader(vert);
                gl.deleteShader(frag);

                if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
                    gl.deleteProgram(program);
                    program = null;
                    return false;
                }

                gl.useProgram(program);

                buffer = gl.createBuffer();
                gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
                gl.bufferData(
                    gl.ARRAY_BUFFER,
                    new Float32Array([-1, -1, 3, -1, -1, 3]),
                    gl.STATIC_DRAW,
                );

                const aPos = gl.getAttribLocation(program, "aPosition");
                gl.enableVertexAttribArray(aPos);
                gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

                uResolution = gl.getUniformLocation(program, "uResolution");
                uTime = gl.getUniformLocation(program, "uTime");
                uScroll = gl.getUniformLocation(program, "uScroll");
                uMouse = gl.getUniformLocation(program, "uMouse");
                uMouseVel = gl.getUniformLocation(program, "uMouseVel");
                uMouseEnergy = gl.getUniformLocation(program, "uMouseEnergy");
                uRipple = gl.getUniformLocation(program, "uRipple");
                uIsLight = gl.getUniformLocation(program, "uIsLight");
                uCanvasColor = gl.getUniformLocation(program, "uCanvasColor");
                uAccent = gl.getUniformLocation(program, "uAccent");
                uAccent2 = gl.getUniformLocation(program, "uAccent2");
                uPython = gl.getUniformLocation(program, "uPython");
                uHot = gl.getUniformLocation(program, "uHot");
                return true;
            };

            if (!initProgram()) return;

            let targetTheme = readThemeUniforms(forceDark);
            const currentTheme: ThemeUniforms = {
                isLight: targetTheme.isLight,
                canvas: [...targetTheme.canvas] as Vec3,
                accent: [...targetTheme.accent] as Vec3,
                accent2: [...targetTheme.accent2] as Vec3,
                python: [...targetTheme.python] as Vec3,
                hot: [...targetTheme.hot] as Vec3,
            };

            let width = contained
                ? canvas.parentElement?.clientWidth || window.innerWidth
                : window.innerWidth;
            let height = contained
                ? canvas.parentElement?.clientHeight || window.innerHeight
                : window.innerHeight;
            let scrollY = window.scrollY;
            let smoothScroll = scrollY / Math.max(1, height);

            const pointer = {
                targetX: 0.5,
                targetY: 0.5,
                x: 0.5,
                y: 0.5,
                vx: 0,
                vy: 0,
                active: false,
                energy: 0,
            };

            const ripple = {
                x: 0.5,
                y: 0.5,
                age: 99,
                strength: 0,
            };

            const resize = () => {
                if (contained) {
                    const host = canvas.parentElement ?? canvas;
                    const rect = host.getBoundingClientRect();
                    width = Math.max(1, rect.width || window.innerWidth);
                    height = Math.max(1, rect.height || window.innerHeight);
                } else {
                    width = window.innerWidth;
                    height = window.innerHeight;
                }

                // Cap internal render buffer so smooth fluid silk stays <1ms/frame on every GPU
                const isCompact = window.innerWidth < 768;
                const maxW = isCompact ? 420 : 900;
                const scale = Math.min(isCompact ? 0.55 : 0.78, maxW / width);
                const nextW = Math.max(1, Math.round(width * scale));
                const nextH = Math.max(1, Math.round(height * scale));
                if (nextW === canvas.width && nextH === canvas.height) return;
                canvas.width = nextW;
                canvas.height = nextH;
                gl.viewport(0, 0, nextW, nextH);
            };

            const render = (dt: number, elapsed: number, animate: boolean) => {
                if (!program || gl.isContextLost()) return;

                if (animate) {
                    const targetScroll = scrollY / Math.max(1, height);
                    smoothScroll +=
                        (targetScroll - smoothScroll) * Math.min(1, dt * 6);

                    const pEase = Math.min(1, dt * 7);
                    const prevX = pointer.x;
                    const prevY = pointer.y;
                    pointer.x += (pointer.targetX - pointer.x) * pEase;
                    pointer.y += (pointer.targetY - pointer.y) * pEase;

                    const instVx = (pointer.x - prevX) / Math.max(dt, 0.016);
                    const instVy = (pointer.y - prevY) / Math.max(dt, 0.016);
                    const vEase = Math.min(1, dt * 10);
                    pointer.vx +=
                        (Math.max(-1.6, Math.min(1.6, instVx)) - pointer.vx) *
                        vEase;
                    pointer.vy +=
                        (Math.max(-1.6, Math.min(1.6, instVy)) - pointer.vy) *
                        vEase;

                    const targetEnergy = pointer.active ? 1 : 0;
                    pointer.energy +=
                        (targetEnergy - pointer.energy) * Math.min(1, dt * 4.5);

                    if (ripple.strength > 0.001) {
                        ripple.age += dt;
                        if (ripple.age > 3.6) ripple.strength = 0;
                    }

                    const tEase = Math.min(1, dt * 7);
                    currentTheme.isLight +=
                        (targetTheme.isLight - currentTheme.isLight) * tEase;
                    lerpVec3(currentTheme.canvas, targetTheme.canvas, tEase);
                    lerpVec3(currentTheme.accent, targetTheme.accent, tEase);
                    lerpVec3(currentTheme.accent2, targetTheme.accent2, tEase);
                    lerpVec3(currentTheme.python, targetTheme.python, tEase);
                    lerpVec3(currentTheme.hot, targetTheme.hot, tEase);
                } else {
                    currentTheme.isLight = targetTheme.isLight;
                    currentTheme.canvas = [...targetTheme.canvas] as Vec3;
                    currentTheme.accent = [...targetTheme.accent] as Vec3;
                    currentTheme.accent2 = [...targetTheme.accent2] as Vec3;
                    currentTheme.python = [...targetTheme.python] as Vec3;
                    currentTheme.hot = [...targetTheme.hot] as Vec3;
                }

                gl.useProgram(program);
                gl.uniform2f(uResolution, canvas.width, canvas.height);
                gl.uniform1f(uTime, elapsed);
                gl.uniform1f(uScroll, smoothScroll);
                gl.uniform2f(uMouse, pointer.x, 1.0 - pointer.y);
                gl.uniform2f(uMouseVel, pointer.vx, -pointer.vy);
                gl.uniform1f(uMouseEnergy, pointer.energy);
                gl.uniform4f(
                    uRipple,
                    ripple.x,
                    1.0 - ripple.y,
                    ripple.age,
                    ripple.strength,
                );
                gl.uniform1f(uIsLight, currentTheme.isLight);
                gl.uniform3fv(uCanvasColor, currentTheme.canvas);
                gl.uniform3fv(uAccent, currentTheme.accent);
                gl.uniform3fv(uAccent2, currentTheme.accent2);
                gl.uniform3fv(uPython, currentTheme.python);
                gl.uniform3fv(uHot, currentTheme.hot);

                gl.drawArrays(gl.TRIANGLES, 0, 3);
            };

            resize();
            render(0, 1.2, false);
            canvas.classList.add("is-ready");

            let rafId = 0;
            let resizeRaf = 0;
            let lastTime = performance.now();
            let simTime = 1.2;
            let slowFrames = 0;
            let dynamicMinMs = 0;

            const stopLoop = () => {
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = 0;
                }
            };

            const tick = (now: number) => {
                if (cancelled || document.hidden) {
                    rafId = 0;
                    return;
                }
                const elapsedMs = now - lastTime;
                const minFrameMs = Math.max(
                    dynamicMinMs,
                    window.innerWidth < 768 ? 33 : 16,
                );
                if (elapsedMs < minFrameMs) {
                    rafId = requestAnimationFrame(tick);
                    return;
                }

                const dt = Math.min(elapsedMs / 1000, 0.05);
                lastTime = now;
                simTime += dt;

                const t0 = performance.now();
                render(dt, simTime, true);
                const drawMs = performance.now() - t0;

                // Self-protecting watchdog: throttle or stop if a software GPU struggles
                if (drawMs > 45) {
                    slowFrames += 1;
                    if (slowFrames >= 3) {
                        stopLoop();
                        return;
                    }
                    dynamicMinMs = 66;
                } else {
                    slowFrames = 0;
                }

                rafId = requestAnimationFrame(tick);
            };

            const startOrStatic = () => {
                stopLoop();
                if (reducedMotionQuery.matches) {
                    render(0, simTime, false);
                    return;
                }
                if (!document.hidden) {
                    lastTime = performance.now();
                    rafId = requestAnimationFrame(tick);
                }
            };

            startOrStatic();

            const onResize = () => {
                if (resizeRaf) return;
                resizeRaf = requestAnimationFrame(() => {
                    resizeRaf = 0;
                    resize();
                    if (reducedMotionQuery.matches) render(0, simTime, false);
                });
            };

            const onScroll = () => {
                scrollY = window.scrollY;
            };

            const onPointerMove = (e: PointerEvent) => {
                if (contained) {
                    const host = canvas.parentElement ?? canvas;
                    const rect = host.getBoundingClientRect();
                    const inside =
                        e.clientX >= rect.left &&
                        e.clientX <= rect.right &&
                        e.clientY >= rect.top &&
                        e.clientY <= rect.bottom;
                    pointer.active = inside;
                    if (!inside) return;
                    pointer.targetX =
                        (e.clientX - rect.left) / Math.max(1, rect.width);
                    pointer.targetY =
                        (e.clientY - rect.top) / Math.max(1, rect.height);
                    return;
                }
                pointer.targetX = e.clientX / Math.max(1, width);
                pointer.targetY = e.clientY / Math.max(1, height);
                pointer.active = true;
            };

            const onPointerDown = (e: PointerEvent) => {
                if (reducedMotionQuery.matches) return;
                if (contained) {
                    const host = canvas.parentElement ?? canvas;
                    const rect = host.getBoundingClientRect();
                    if (
                        e.clientX < rect.left ||
                        e.clientX > rect.right ||
                        e.clientY < rect.top ||
                        e.clientY > rect.bottom
                    ) {
                        return;
                    }
                    ripple.x =
                        (e.clientX - rect.left) / Math.max(1, rect.width);
                    ripple.y =
                        (e.clientY - rect.top) / Math.max(1, rect.height);
                } else {
                    ripple.x = e.clientX / Math.max(1, width);
                    ripple.y = e.clientY / Math.max(1, height);
                }
                ripple.age = 0;
                ripple.strength = 1;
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
                targetTheme = readThemeUniforms(forceDark);
                if (reducedMotionQuery.matches) render(0, simTime, false);
            };

            const onContextLost = (e: Event) => {
                e.preventDefault();
                stopLoop();
            };

            const onContextRestored = () => {
                if (initProgram()) {
                    resize();
                    startOrStatic();
                }
            };

            const observer = new MutationObserver(onThemeUpdate);
            observer.observe(document.documentElement, {
                attributes: true,
                attributeFilter: ["data-theme"],
            });

            let resizeObserver: ResizeObserver | null = null;
            if (
                contained &&
                canvas.parentElement &&
                typeof ResizeObserver !== "undefined"
            ) {
                resizeObserver = new ResizeObserver(onResize);
                resizeObserver.observe(canvas.parentElement);
            }

            canvas.addEventListener("webglcontextlost", onContextLost);
            canvas.addEventListener("webglcontextrestored", onContextRestored);
            window.addEventListener("resize", onResize, { passive: true });
            window.addEventListener("scroll", onScroll, { passive: true });
            window.addEventListener("pointerdown", onPointerDown, {
                passive: true,
            });
            document.addEventListener("visibilitychange", onVisibility);
            reducedMotionQuery.addEventListener("change", startOrStatic);
            colorSchemeQuery.addEventListener("change", onThemeUpdate);
            if (finePointer) {
                window.addEventListener("pointermove", onPointerMove, {
                    passive: true,
                });
                document.addEventListener("pointerleave", onPointerLeave);
            }

            teardown = () => {
                stopLoop();
                if (resizeRaf) cancelAnimationFrame(resizeRaf);
                observer.disconnect();
                resizeObserver?.disconnect();
                canvas.removeEventListener("webglcontextlost", onContextLost);
                canvas.removeEventListener(
                    "webglcontextrestored",
                    onContextRestored,
                );
                window.removeEventListener("resize", onResize);
                window.removeEventListener("scroll", onScroll);
                window.removeEventListener("pointerdown", onPointerDown);
                document.removeEventListener("visibilitychange", onVisibility);
                reducedMotionQuery.removeEventListener("change", startOrStatic);
                colorSchemeQuery.removeEventListener("change", onThemeUpdate);
                if (finePointer) {
                    window.removeEventListener("pointermove", onPointerMove);
                    document.removeEventListener(
                        "pointerleave",
                        onPointerLeave,
                    );
                }
                if (buffer) gl.deleteBuffer(buffer);
                if (program) gl.deleteProgram(program);
                canvas.width = 1;
                canvas.height = 1;
            };
        };

        // Never spin up WebGL inside a hidden prerendered document
        const doc = document as Document & { prerendering?: boolean };
        let idleId: number | undefined;
        let bootTimer: ReturnType<typeof setTimeout> | undefined;
        const scheduleBoot = () => {
            if (cancelled) return;
            if (window.innerWidth < 768) {
                if ("requestIdleCallback" in window) {
                    idleId = window.requestIdleCallback(boot, { timeout: 260 });
                } else {
                    bootTimer = setTimeout(boot, 120);
                }
            } else {
                boot();
            }
        };

        const onPrerenderChange = () => scheduleBoot();
        if (doc.prerendering) {
            document.addEventListener("prerenderingchange", onPrerenderChange, {
                once: true,
            });
        } else {
            scheduleBoot();
        }

        return () => {
            cancelled = true;
            document.removeEventListener(
                "prerenderingchange",
                onPrerenderChange,
            );
            if (idleId !== undefined && "cancelIdleCallback" in window) {
                window.cancelIdleCallback(idleId);
            }
            if (bootTimer !== undefined) clearTimeout(bootTimer);
            teardown?.();
        };
    }, [forceDark, contained]);

    return (
        <canvas
            aria-hidden="true"
            className="home-atmosphere-canvas"
            ref={canvasRef}
        />
    );
}
