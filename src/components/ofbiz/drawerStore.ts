type Listener = () => void;

let isOpen = false;
const listeners = new Set<Listener>();

export const ofbizDrawerStore = {
    subscribe(listener: Listener) {
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    },
    get: () => isOpen,
    getServer: () => false,
    set(next: boolean) {
        if (next === isOpen) return;
        isOpen = next;
        listeners.forEach(l => l());
    },
};

export const OFBIZ_MENU_BUTTON_ID = "ofb-menu-button";
export const OFBIZ_DRAWER_ID = "ofb-drawer";
