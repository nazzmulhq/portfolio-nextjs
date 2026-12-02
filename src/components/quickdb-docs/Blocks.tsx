import Image from "next/image";
import Link from "next/link";
import Clip from "./Clip";
import { DB_CATEGORIES } from "./product";
import Figure from "./Figure";
import { GALLERY } from "./gallery";
import Inline, { slugify } from "./Inline";
import type { Block } from "./types";

const GROUP_LABEL: Record<string, string> = {
    statistics: "Statistics",
    relations: "Relations & graphs",
    case: "Special use cases",
};

function ChartGallery() {
    // Group by family (column, line, pie…) inside each top-level group.
    const groups = Object.keys(GROUP_LABEL).map(g => {
        const items = GALLERY.filter(i => i.group === g);
        const types = [...new Set(items.map(i => i.type))];
        return { g, items, types };
    });
    return (
        <div className="qd-gallery">
            {groups.map(({ g, items, types }) => (
                <section key={g} aria-labelledby={`gallery-${g}`}>
                    <h2 id={`gallery-${g}`} className="qd-h2">
                        {GROUP_LABEL[g]}{" "}
                        <span className="qd-count">{items.length}</span>
                    </h2>
                    {types.map(type => (
                        <div key={type} className="qd-gallery-family">
                            <h3 className="qd-h3" id={`gallery-${g}-${type}`}>
                                {type
                                    .replace(/-/g, " ")
                                    .replace(/([a-z])([A-Z])/g, "$1 $2")}
                            </h3>
                            <ul className="qd-gallery-grid">
                                {items
                                    .filter(i => i.type === type)
                                    .map(i => (
                                        <li key={i.slug}>
                                            <Image
                                                src={`/images/quickdb-docs/charts/${i.slug}.webp`}
                                                alt={`${i.title} (${type} chart)`}
                                                width={i.w}
                                                height={i.h}
                                                loading="lazy"
                                                sizes="(max-width: 640px) 50vw, 13rem"
                                            />
                                            <span>{i.title}</span>
                                        </li>
                                    ))}
                            </ul>
                        </div>
                    ))}
                </section>
            ))}
        </div>
    );
}

function Databases() {
    return (
        <div className="qd-dbs">
            {DB_CATEGORIES.map(cat => (
                <div key={cat.label} className="qd-db-family">
                    <h3 className="qd-h3" id={slugify(cat.label)}>
                        {cat.label}{" "}
                        <span className="qd-count">{cat.items.length}</span>
                    </h3>
                    <ul>
                        {cat.items.map(db => (
                            <li key={db}>{db}</li>
                        ))}
                    </ul>
                </div>
            ))}
        </div>
    );
}

/** Renders a page's content blocks. The first picture or clip loads eagerly (LCP). */
export default function Blocks({ blocks }: { blocks: Block[] }) {
    const firstShotBlock = blocks.findIndex(
        b =>
            b.t === "shot" ||
            b.t === "clip" ||
            (b.t === "steps" && b.items.some(s => s.shot)),
    );
    return (
        <>
            {blocks.map((b, i) => {
                // Static content: the position is a stable identity.
                const key = `b${i}`;
                const isFirst = i === firstShotBlock;
                switch (b.t) {
                    case "p":
                        return (
                            <p key={key} className="qd-p">
                                <Inline text={b.text} />
                            </p>
                        );
                    case "h2":
                        return (
                            <h2
                                key={key}
                                id={b.id ?? slugify(b.text)}
                                className="qd-h2"
                            >
                                <a
                                    href={`#${b.id ?? slugify(b.text)}`}
                                    className="qd-anchor"
                                >
                                    <Inline text={b.text} />
                                </a>
                            </h2>
                        );
                    case "h3":
                        return (
                            <h3
                                key={key}
                                id={b.id ?? slugify(b.text)}
                                className="qd-h3"
                            >
                                <Inline text={b.text} />
                            </h3>
                        );
                    case "steps": {
                        const firstStepShot = isFirst
                            ? b.items.findIndex(s => s.shot)
                            : -1;
                        return (
                            <ol key={key} className="qd-steps">
                                {b.items.map((s, si) => (
                                    <li key={s.title}>
                                        <div className="qd-step-body">
                                            <p className="qd-step-title">
                                                <Inline text={s.title} />
                                            </p>
                                            {s.body && (
                                                <p className="qd-p">
                                                    <Inline text={s.body} />
                                                </p>
                                            )}
                                            {s.list && (
                                                <ul className="qd-list">
                                                    {s.list.map(li => (
                                                        <li key={li}>
                                                            <Inline text={li} />
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                            {s.shot && (
                                                <Figure
                                                    id={s.shot}
                                                    caption={s.caption}
                                                    priority={
                                                        si === firstStepShot
                                                    }
                                                />
                                            )}
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        );
                    }
                    case "shot":
                        return (
                            <Figure
                                key={key}
                                id={b.id}
                                caption={b.caption}
                                priority={isFirst}
                            />
                        );
                    case "clip":
                        return (
                            <Clip
                                key={key}
                                id={b.id}
                                caption={b.caption}
                                priority={isFirst}
                            />
                        );
                    case "list":
                        return (
                            <ul key={key} className="qd-list">
                                {b.items.map(li => (
                                    <li key={li}>
                                        <Inline text={li} />
                                    </li>
                                ))}
                            </ul>
                        );
                    case "note":
                    case "tip":
                    case "warn":
                        return (
                            <aside
                                key={key}
                                className={`qd-callout qd-callout-${b.t}`}
                            >
                                <span className="qd-callout-label">
                                    {b.t === "tip"
                                        ? "Tip"
                                        : b.t === "warn"
                                          ? "Careful"
                                          : "Note"}
                                </span>
                                <p>
                                    <Inline text={b.text} />
                                </p>
                            </aside>
                        );
                    case "table":
                        return (
                            <div key={key} className="qd-table-wrap">
                                <table className="qd-table">
                                    <thead>
                                        <tr>
                                            {b.head.map(h => (
                                                <th key={h} scope="col">
                                                    {h}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {b.rows.map(r => (
                                            <tr key={r.join("|")}>
                                                {r.map((c, ci) => (
                                                    <td key={`${ci}:${c}`}>
                                                        <Inline text={c} />
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        );
                    case "code":
                        return (
                            <pre
                                key={key}
                                className="qd-code"
                                data-lang={b.lang}
                            >
                                <code>{b.code}</code>
                            </pre>
                        );
                    case "cards":
                        return (
                            <ul key={key} className="qd-cards">
                                {b.items.map(c => (
                                    <li key={c.href}>
                                        <Link href={c.href} className="qd-card">
                                            <strong>{c.title}</strong>
                                            <span>
                                                <Inline text={c.body} />
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        );
                    case "gallery":
                        return <ChartGallery key={key} />;
                    case "databases":
                        return <Databases key={key} />;
                    default:
                        return null;
                }
            })}
        </>
    );
}

/** Headings for the "On this page" list. */
export function tocOf(
    blocks: Block[],
): { id: string; text: string; level: 2 | 3 }[] {
    const out: { id: string; text: string; level: 2 | 3 }[] = [];
    for (const b of blocks) {
        if (b.t === "h2")
            out.push({ id: b.id ?? slugify(b.text), text: b.text, level: 2 });
        if (b.t === "h3")
            out.push({ id: b.id ?? slugify(b.text), text: b.text, level: 3 });
        if (b.t === "gallery") {
            out.push({
                id: "gallery-statistics",
                text: "Statistics",
                level: 2,
            });
            out.push({
                id: "gallery-relations",
                text: "Relations & graphs",
                level: 2,
            });
            out.push({
                id: "gallery-case",
                text: "Special use cases",
                level: 2,
            });
        }
    }
    return out;
}
