"use client";

import { useEffect } from "react";

/** Opens whatever hides `el`: its availability popover and the folds around it. */
function reveal(el: HTMLElement) {
    for (let d = el.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
    const pop = el.closest<HTMLElement>("[popover]");
    if (pop && !pop.matches(":popover-open")) pop.showPopover();
}

/** Marks the clock of the popover around `el` as set while any of its fields holds something. */
function syncClock(el: Element) {
    const when = el.closest(".qdb-when");
    if (!when) return;
    const set = [...when.querySelectorAll("input")].some(i => i.value !== "" || i.validity.badInput);
    if (set) when.setAttribute("data-set", "true");
    else when.removeAttribute("data-set");
}

/**
 * The live parts of the plan form's availability popovers (native `popover`
 * elements, which open, stack and close without script):
 *
 * - Save with a field the browser rejects (a date picked with its time left at
 *   --:--) opens the popover and folds around it first. A field inside a closed
 *   popover can't be pointed at, so the browser would refuse the save without
 *   a word.
 * - The clock turns amber as soon as a field holds something, not only after saving.
 * - Clear empties a popover's fields.
 */
export default function AvailabilityFields({ formId }: { formId: string }) {
    useEffect(() => {
        const form = document.getElementById(formId);
        if (!(form instanceof HTMLFormElement)) return undefined;
        // One save fires `invalid` for every bad field, in order, and the
        // browser then points at the first: open only that one's popover
        // (opening another would close it again).
        let revealing = false;
        const onInvalid = (event: Event) => {
            if (revealing || !(event.target instanceof HTMLElement)) return;
            revealing = true;
            reveal(event.target);
            window.setTimeout(() => {
                revealing = false;
            }, 0);
        };
        // A half-typed date fires no `input` (its value stays "" until it's
        // whole), so key presses and leaving the field update the clock too.
        const onInput = (event: Event) => {
            if (event.target instanceof HTMLInputElement && event.target.closest(".qdb-when-pop")) syncClock(event.target);
        };
        const onClick = (event: MouseEvent) => {
            const button = event.target instanceof Element ? event.target.closest("[data-gate-clear]") : null;
            const pop = button?.closest(".qdb-when-pop");
            if (!pop) return;
            const inputs = [...pop.querySelectorAll("input")];
            for (const input of inputs) input.value = "";
            syncClock(pop);
            inputs[0]?.focus();
        };
        form.addEventListener("invalid", onInvalid, true);
        for (const type of ["input", "keyup", "focusout"]) form.addEventListener(type, onInput);
        form.addEventListener("click", onClick);
        return () => {
            form.removeEventListener("invalid", onInvalid, true);
            for (const type of ["input", "keyup", "focusout"]) form.removeEventListener(type, onInput);
            form.removeEventListener("click", onClick);
        };
    }, [formId]);
    return null;
}
