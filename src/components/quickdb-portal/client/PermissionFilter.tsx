"use client";

import { useEffect, useState } from "react";

export interface ScopeChip {
    id: string;
    label: string;
    count: number;
}

/**
 * Search box and scope chips for the plan's tools and actions, plus the live
 * parts of the plan form: per-group "x/y" counts and the Enable all / Disable
 * all buttons. The rows, counts and buttons are server-rendered; without
 * JavaScript the form still posts every switch as it stands.
 */
export default function PermissionFilter({
    formId,
    listId,
    chips,
    placeholder,
}: {
    formId: string;
    listId: string;
    chips: ScopeChip[];
    placeholder: string;
}) {
    const [query, setQuery] = useState("");
    const [scope, setScope] = useState("all");

    // Filter rows; hide a group with no matching row and open the ones that match a search.
    useEffect(() => {
        const list = document.getElementById(listId);
        if (!list) return;
        const q = query.trim().toLowerCase();
        for (const group of list.querySelectorAll<HTMLDetailsElement>("[data-perm-group]")) {
            let shown = 0;
            for (const row of group.querySelectorAll<HTMLElement>("[data-perm]")) {
                const match =
                    (scope === "all" || row.dataset.scope === scope) &&
                    (!q || (row.dataset.search ?? "").includes(q));
                row.hidden = !match;
                if (match) shown += 1;
            }
            group.hidden = shown === 0;
            if (shown > 0 && (q || scope !== "all")) group.open = true;
        }
    }, [query, scope, listId]);

    // Live counts and bulk switches, delegated on the form.
    useEffect(() => {
        const form = document.getElementById(formId);
        if (!(form instanceof HTMLFormElement)) return undefined;

        const toggles = (group: string) =>
            [...form.querySelectorAll<HTMLInputElement>("input[data-group]")].filter(
                i => group === "*" || i.dataset.group === group,
            );

        const refresh = () => {
            // The page header's total sits outside the form, so look page-wide.
            for (const el of document.querySelectorAll<HTMLElement>("[data-count]")) {
                const inputs = toggles(el.dataset.count ?? "*");
                const on = inputs.filter(i => i.checked).length;
                const suffix = el.dataset.countSuffix;
                el.textContent = suffix ? `${on} / ${inputs.length} ${suffix}` : `${on}/${inputs.length}`;
            }
            for (const button of form.querySelectorAll<HTMLButtonElement>("button[data-bulk]")) {
                const inputs = toggles(button.dataset.bulk ?? "");
                button.textContent = inputs.length > 0 && inputs.every(i => i.checked) ? "Disable all" : "Enable all";
            }
        };

        const onClick = (event: MouseEvent) => {
            const button = (event.target as Element | null)?.closest<HTMLButtonElement>("button[data-bulk]");
            if (!button || !form.contains(button)) return;
            // The button sits in the group's <summary>: don't fold the group too.
            event.preventDefault();
            const inputs = toggles(button.dataset.bulk ?? "").filter(i => !i.disabled);
            const next = !inputs.every(i => i.checked);
            for (const input of inputs) input.checked = next;
            refresh();
        };

        form.addEventListener("change", refresh);
        form.addEventListener("click", onClick);
        refresh();
        return () => {
            form.removeEventListener("change", refresh);
            form.removeEventListener("click", onClick);
        };
    }, [formId]);

    return (
        <section className="qdb-toolbar" aria-label="Filter tools and actions">
            <div className="qdb-search" role="search">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                    <circle cx="11" cy="11" r="6.5" />
                    <path d="m20 20-4.2-4.2" strokeLinecap="round" />
                </svg>
                <input
                    className="qdb-input"
                    type="search"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    // Inside the plan form: Enter must filter, not submit the plan.
                    onKeyDown={e => {
                        if (e.key === "Enter") e.preventDefault();
                    }}
                    placeholder={placeholder}
                    aria-label="Filter tools and actions"
                    aria-controls={listId}
                />
            </div>
            <div className="qdb-chips" role="group" aria-label="Filter by scope">
                {chips.map(chip => (
                    <button
                        key={chip.id}
                        type="button"
                        className="qdb-chip"
                        aria-pressed={scope === chip.id}
                        aria-controls={listId}
                        onClick={() => setScope(chip.id)}
                    >
                        {chip.label} ({chip.count})
                    </button>
                ))}
            </div>
        </section>
    );
}
