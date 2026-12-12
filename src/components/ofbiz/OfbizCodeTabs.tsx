"use client";

import { useState } from "react";
import type { OfbizField, OfbizFkOut } from "@src/lib/ofbiz/types";

function toPyType(pgType: string, nullable: boolean): string {
    const t = pgType.toLowerCase();
    let py = "str";
    if (t.includes("numeric") || t.includes("decimal")) py = "Decimal";
    else if (t.includes("double") || t.includes("real") || t.includes("float"))
        py = "float";
    else if (t.includes("int") || t.includes("bigint") || t.includes("smallint"))
        py = "int";
    else if (t.includes("bool")) py = "bool";
    else if (t.includes("timestamp") || t.includes("datetime"))
        py = "datetime";
    else if (t === "date") py = "date";
    else if (t === "time" || t.startsWith("time ")) py = "time";
    else if (t.includes("bytea") || t.includes("oid")) py = "bytes";
    return nullable ? `${py} | None` : py;
}

function toSaColumnType(pgType: string): string {
    const t = pgType.toLowerCase();
    const mVar = t.match(/(?:character varying|varchar)\((\d+)\)/);
    if (mVar) return `String(${mVar[1]})`;
    const mChar = t.match(/(?:character|bpchar|char)\((\d+)\)/);
    if (mChar) return `String(${mChar[1]})`;
    const mNum = t.match(/numeric\((\d+),(\d+)\)/);
    if (mNum) return `Numeric(${mNum[1]}, ${mNum[2]})`;
    const mNumSingle = t.match(/numeric\((\d+)\)/);
    if (mNumSingle) return `Numeric(${mNumSingle[1]})`;
    if (t.includes("timestamp")) return "DateTime(timezone=True)";
    if (t === "date") return "Date";
    if (t.includes("text")) return "Text";
    if (t.includes("double") || t.includes("float")) return "Float";
    if (t.includes("bytea")) return "LargeBinary";
    return "String";
}

export default function OfbizCodeTabs({
    tableName,
    modelClass,
    pkCols,
    fields,
    fksOut,
}: {
    tableName: string;
    modelClass: string;
    pkCols: string[];
    fields: OfbizField[];
    fksOut: OfbizFkOut[];
}) {
    const [tab, setTab] = useState<"sql" | "sqlalchemy">("sql");
    const [copied, setCopied] = useState(false);

    const selectCols = fields.slice(0, 8).map(f => `    t.${f.name}`);
    const joins = fksOut
        .slice(0, 4)
        .map((fk, idx) => {
            const alias = `p${idx + 1}`;
            const onCond = fk.cols
                .map((c, i) => `t.${c} = ${alias}.${fk.refCols[i] ?? c}`)
                .join(" AND ");
            return `LEFT JOIN core.${fk.refTable} AS ${alias} ON ${onCond}`;
        })
        .join("\n");

    const sqlSnippet = [
        `-- PostgreSQL Query for core.${tableName} (${fields.length} columns)`,
        `SELECT`,
        selectCols.join(",\n") + (fields.length > 8 ? "\n    -- ..." : ""),
        `FROM core.${tableName} AS t`,
        joins,
        pkCols.length > 0
            ? `ORDER BY ${pkCols.map(c => `t.${c}`).join(", ")}`
            : "",
        `LIMIT 50;`,
    ]
        .filter(Boolean)
        .join("\n");

    const saLines = fields.slice(0, 14).map(f => {
        const pyT = toPyType(f.pgType, f.nullable);
        const saT = toSaColumnType(f.pgType);
        const opts: string[] = [];
        if (f.fks.length > 0) {
            opts.push(
                `ForeignKey("core.${f.fks[0].refTable}.${f.fks[0].refCol}")`,
            );
        }
        if (f.pk) opts.push("primary_key=True");
        if (f.nullable && !f.pk) opts.push("nullable=True");
        const args = [saT, ...opts].join(", ");
        return `    ${f.name}: Mapped[${pyT}] = mapped_column(${args})`;
    });

    const saSnippet = [
        `class ${modelClass}(Base):`,
        `    __tablename__ = "${tableName}"`,
        `    __table_args__ = {"schema": "core"}`,
        "",
        ...saLines,
        fields.length > 14
            ? `    # ... +${fields.length - 14} more columns`
            : "",
    ]
        .filter(line => line !== "")
        .join("\n");

    const activeText = tab === "sql" ? sqlSnippet : saSnippet;

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(activeText);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch {
            /* ignore clipboard restrictions */
        }
    };

    return (
        <div className="ofb-card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="ofb-tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "sql"}
                        className={`ofb-tab-btn${tab === "sql" ? " is-active" : ""}`}
                        onClick={() => setTab("sql")}
                    >
                        PostgreSQL Query
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "sqlalchemy"}
                        className={`ofb-tab-btn${tab === "sqlalchemy" ? " is-active" : ""}`}
                        onClick={() => setTab("sqlalchemy")}
                    >
                        SQLAlchemy 2.0 Model
                    </button>
                </div>

                <button
                    type="button"
                    onClick={handleCopy}
                    className="ofb-tab-btn"
                >
                    {copied ? "✓ কপি হয়েছে" : "কোড কপি করুন"}
                </button>
            </div>

            <pre className="ofb-code-block">{activeText}</pre>
        </div>
    );
}
