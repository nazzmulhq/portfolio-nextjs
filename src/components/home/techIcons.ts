import {
    siAntdesign,
    siCelery,
    siDjango,
    siDocker,
    siFastapi,
    siGithubactions,
    siGo,
    siJavascript,
    siKubernetes,
    siLinux,
    siMongodb,
    siMysql,
    siNestjs,
    siNextdotjs,
    siNodedotjs,
    siPostgresql,
    siPydantic,
    siPytest,
    siPython,
    siReact,
    siRedis,
    siRedux,
    siSqlalchemy,
    siTailwindcss,
    siTypescript,
} from "simple-icons";

export interface TechIcon {
    /** Path data. Brand marks are single filled paths; concept glyphs are stroked. */
    paths: string[];
    /** Brand colour, revealed on hover. Concept glyphs inherit the accent instead. */
    hex?: string;
    stroke?: boolean;
}

/**
 * Near-black brand colours (Next.js #000, Django #092E20) disappear on the dark
 * canvas, so they fall back to the text colour.
 */
const isTooDark = (hex: string) => {
    const n = parseInt(hex, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 60;
};

const brand = (icon: { path: string; hex: string }): TechIcon => ({
    paths: [icon.path],
    hex: isTooDark(icon.hex) ? undefined : `#${icon.hex}`,
});

/**
 * Some entries — REST APIs, Microservices, CI/CD, SQL — are concepts rather
 * than products, so no brand mark exists. They get hand-drawn stroked glyphs
 * on the same 24-unit grid.
 */
const CONCEPT: Record<string, TechIcon> = {
    "REST APIs": {
        stroke: true,
        paths: [
            "M9 3H7.5A2.5 2.5 0 0 0 5 5.5v3A2.5 2.5 0 0 1 2.5 11 2.5 2.5 0 0 1 5 13.5v3A2.5 2.5 0 0 0 7.5 19H9",
            "M15 3h1.5A2.5 2.5 0 0 1 19 5.5v3a2.5 2.5 0 0 0 2.5 2.5 2.5 2.5 0 0 0-2.5 2.5v3a2.5 2.5 0 0 1-2.5 2.5H15",
        ],
    },
    "Microservices": {
        stroke: true,
        paths: [
            "M12 2.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z",
            "M4.5 16a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z",
            "M19.5 16a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z",
            "M10.2 7.1 6.3 14.4",
            "M13.8 7.1l3.9 7.3",
            "M7 18.5h10",
        ],
    },
    "CI/CD": {
        stroke: true,
        paths: ["M20.5 12a8.5 8.5 0 1 1-2.5-6", "M20.5 3v5h-5"],
    },
    "SQL": {
        stroke: true,
        paths: [
            "M4 6c0-1.66 3.58-3 8-3s8 1.34 8 3-3.58 3-8 3-8-1.34-8-3Z",
            "M4 6v12c0 1.66 3.58 3 8 3s8-1.34 8-3V6",
            "M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3",
        ],
    },
};

const BRANDS: Record<string, TechIcon> = {
    "TypeScript": brand(siTypescript),
    "JavaScript": brand(siJavascript),
    "Python": brand(siPython),
    "Go (beginner)": brand(siGo),
    "React.js": brand(siReact),
    "Next.js": brand(siNextdotjs),
    "Redux Toolkit": brand(siRedux),
    "TailwindCSS": brand(siTailwindcss),
    "Ant Design": brand(siAntdesign),
    "Nest.js": brand(siNestjs),
    "NestJS": brand(siNestjs),
    "Node.js": brand(siNodedotjs),
    "FastAPI": brand(siFastapi),
    "Django": brand(siDjango),
    "Pydantic": brand(siPydantic),
    "SQLAlchemy": brand(siSqlalchemy),
    "Celery": brand(siCelery),
    "pytest": brand(siPytest),
    "PostgreSQL": brand(siPostgresql),
    "MySQL": brand(siMysql),
    "MongoDB": brand(siMongodb),
    "Redis": brand(siRedis),
    "Docker": brand(siDocker),
    "Kubernetes": brand(siKubernetes),
    "GitHub Actions": brand(siGithubactions),
    "Linux": brand(siLinux),
};

const ICONS: Record<string, TechIcon> = { ...BRANDS, ...CONCEPT };

/** Looks up an icon, ignoring version suffixes such as "Next.js 16". */
export const iconFor = (name: string): TechIcon | undefined =>
    ICONS[name] ?? ICONS[name.replace(/\s+\d+$/, "")];

export default ICONS;
