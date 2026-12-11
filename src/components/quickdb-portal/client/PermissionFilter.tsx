"use client";

import { useEffect, useState } from "react";

export interface ScopeChip {
    id: string;
    label: string;
    count: number;
}

/**
 * Search box and scope chips for the plan's tools and actions, plus the live
 * parts of the plan form: the "x/y" counts, the Enable all / Disable all
 * buttons, the copies of an action listed under several tools (one plan
 * feature, kept in step) and the lock on a switched-off tool's actions. The
 * rows, counts and locks are server-rendered; without JavaScript the form
 * still posts every switch as it stands (an action is on if any copy is).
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
        const filtering = q !== "" || scope !== "all";
        const textMatch = (row: HTMLElement) => !q || (row.dataset.search ?? "").includes(q);
        const scopeMatch = (row: HTMLElement) => scope === "all" || row.dataset.scope === scope;
        for (const group of list.querySelectorAll<HTMLDetailsElement>("[data-perm-group]")) {
            let shown = 0;
            for (const block of group.querySelectorAll<HTMLElement>("[data-tool-block]")) {
                const toolRow = block.querySelector<HTMLElement>(":scope > [data-perm]");
                const toolText = toolRow ? textMatch(toolRow) : false;
                let actionsShown = 0;
                for (const row of block.querySelectorAll<HTMLElement>("[data-tool-actions] [data-perm]")) {
                    // A tool that matches the search keeps every action listed under it.
                    const match = scope !== "tool" && scopeMatch(row) && (toolText || textMatch(row));
                    row.hidden = !match;
                    if (match) actionsShown += 1;
                }
                const actions = block.querySelector<HTMLDetailsElement>("[data-tool-actions]");
                if (actions) {
                    actions.hidden = actionsShown === 0;
                    if (actionsShown > 0 && filtering) actions.open = true;
                }
                // A tool shows when it matches, or as the heading of the actions that do.
                const visible = ((scope === "all" || scope === "tool") && toolText) || actionsShown > 0;
                block.hidden = !visible;
                if (visible) shown += 1;
            }
            // Rows outside a tool (custom features).
            for (const row of group.querySelectorAll<HTMLElement>("[data-perm]")) {
                if (row.closest("[data-tool-block]")) continue;
                const match = scopeMatch(row) && textMatch(row);
                row.hidden = !match;
                if (match) shown += 1;
            }
            group.hidden = shown === 0;
            if (shown > 0 && filtering) group.open = true;
        }
    }, [query, scope, listId]);

    // Live counts, bulk switches, shared-action copies and tool locks, delegated on the form.
    useEffect(() => {
        const form = document.getElementById(formId);
        if (!(form instanceof HTMLFormElement)) return undefined;

        // `in:<tool>` is the actions listed under a tool; `*` every feature once
        // (copies of a shared action carry no data-group); otherwise a data-group.
        const toggles = (group: string): HTMLInputElement[] => {
            if (group.startsWith("in:")) {
                const block = form.querySelector(`[data-tool-block="${CSS.escape(group.slice(3))}"]`);
                return block ? [...block.querySelectorAll<HTMLInputElement>("[data-tool-actions] input[data-key]")] : [];
            }
            return [...form.querySelectorAll<HTMLInputElement>("input[data-group]")].filter(
                i => group === "*" || i.dataset.group === group,
            );
        };

        const setFeature = (key: string, checked: boolean) => {
            for (const input of form.querySelectorAll<HTMLInputElement>(`input[data-key="${CSS.escape(key)}"]`)) {
                input.checked = checked;
            }
        };

        // A switched-off tool locks the actions nested under it.
        const markTools = () => {
            for (const block of form.querySelectorAll<HTMLElement>("[data-tool-block]")) {
                const key = CSS.escape(block.dataset.toolBlock ?? "");
                const toolSwitch = block.querySelector<HTMLInputElement>(`:scope > [data-perm] input[data-key="${key}"]`);
                if (toolSwitch) block.toggleAttribute("data-off", !toolSwitch.checked);
            }
        };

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

        const onChange = (event: Event) => {
            const input = event.target;
            if (input instanceof HTMLInputElement && input.dataset.key) setFeature(input.dataset.key, input.checked);
            markTools();
            refresh();
        };

        const onClick = (event: MouseEvent) => {
            const button = (event.target as Element | null)?.closest<HTMLButtonElement>("button[data-bulk]");
            if (!button || !form.contains(button)) return;
            // The button sits in the group's <summary>: don't fold the group too.
            event.preventDefault();
            const inputs = toggles(button.dataset.bulk ?? "").filter(i => !i.disabled);
            const next = !inputs.every(i => i.checked);
            for (const input of inputs) {
                if (input.dataset.key) setFeature(input.dataset.key, next);
                else input.checked = next;
            }
            markTools();
            refresh();
        };

        form.addEventListener("change", onChange);
        form.addEventListener("click", onClick);
        markTools();
        refresh();
        return () => {
            form.removeEventListener("change", onChange);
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
