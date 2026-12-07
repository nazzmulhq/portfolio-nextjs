/**
 * Open/closed state of the blog's mobile navigation drawer. The ☰ button
 * sits in the header and the drawer outside it (the header's backdrop-filter
 * would trap a position: fixed child), so the two share this tiny store.
 */

type Listener = () => void;

let open = false;
const listeners = new Set<Listener>();

export const drawerStore = {
    subscribe(listener: Listener) {
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    },
    get: () => open,
    getServer: () => false,
    set(next: boolean) {
        if (next === open) return;
        open = next;
        listeners.forEach(l => l());
    },
};

export const MENU_BUTTON_ID = "bl-menu-button";
export const DRAWER_ID = "bl-drawer";
