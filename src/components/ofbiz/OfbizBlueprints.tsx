"use client";

import Link from "next/link";
import { useState } from "react";
import type { OfbizBlueprint } from "@src/lib/ofbiz/types";
import OfbizRichText from "./OfbizRichText";

export default function OfbizBlueprints({
    blueprints,
    tableToDomain,
}: {
    blueprints: OfbizBlueprint[];
    tableToDomain: Record<string, string>;
}) {
    const [activeNum, setActiveNum] = useState(blueprints[0]?.num ?? 1);
    const current =
        blueprints.find(bp => bp.num === activeNum) ?? blueprints[0];

    if (!current) return null;

    return (
        <div className="ofb-card space-y-4">
            <div className="ofb-tabs" role="tablist" aria-label="Enterprise Flows">
                {blueprints.map(bp => {
                    const active = bp.num === current.num;
                    const shortLabel = bp.title.split("(")[0].trim();
                    return (
                        <button
                            key={bp.num}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            className={`ofb-tab-btn${active ? " is-active" : ""}`}
                            onClick={() => setActiveNum(bp.num)}
                        >
                            {bp.num}. {shortLabel}
                        </button>
                    );
                })}
            </div>

            <div className="space-y-3 rounded-xl border border-line bg-[color-mix(in_srgb,var(--surface-2)_65%,transparent)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-fg">
                        {current.title}
                    </h3>
                    <span className="ofb-chip ofb-chip--accent">
                        {current.steps.length} টি সংযুক্ত টেবিল
                    </span>
                </div>

                <p className="text-sm leading-relaxed text-muted">
                    <OfbizRichText
                        text={current.description}
                        tableToDomain={tableToDomain}
                    />
                </p>

                <div className="ofb-flow-chain pt-1" aria-label="Process steps">
                    {current.steps.map((step, idx) => (
                        <span
                            key={`${step.table}-${idx}`}
                            className="inline-flex items-center gap-1.5"
                        >
                            {idx > 0 && (
                                <span
                                    aria-hidden="true"
                                    className="ofb-flow-arrow"
                                >
                                    →
                                </span>
                            )}
                            <Link
                                href={`/ofbiz/${step.domainKey}/${step.table}`}
                                className="ofb-flow-node"
                                title={`${step.table} (${step.domainKey})`}
                            >
                                <span className="text-[10px] text-faint">
                                    {idx + 1}
                                </span>
                                <span>{step.table}</span>
                            </Link>
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
}
