import { afterEach, describe, expect, it, vi } from "vitest";

import {
    readSyncedTab,
    subscribeSyncedTab,
    TAB_SYNC_EVENT,
    writeSyncedTab,
} from "./preferences.js";

describe("preferences (synced code tabs)", () => {
    afterEach(() => {
        if (typeof window !== "undefined" && window.localStorage) {
            window.localStorage.clear();
        }
    });

    it("returns undefined when no value is stored", () => {
        expect(readSyncedTab("pkg-manager")).toBeUndefined();
    });

    it("persists values via writeSyncedTab and notifies subscribers for the same groupId", () => {
        const received: string[] = [];
        const otherReceived: string[] = [];

        const unsubA = subscribeSyncedTab("pkg-manager", (value) => {
            received.push(value);
        });
        const unsubB = subscribeSyncedTab("framework", (value) => {
            otherReceived.push(value);
        });

        // In Node test env without window/localStorage, writeSyncedTab is a safe no-op;
        // stub minimal window + localStorage to verify browser sync behavior.
        const store = new Map<string, string>();
        const listeners = new Map<string, Set<(event: Event) => void>>();
        const mockWindow = {
            localStorage: {
                getItem: (key: string) => store.get(key) ?? null,
                setItem: (key: string, value: string) => {
                    store.set(key, value);
                },
            },
            addEventListener: (type: string, fn: (event: Event) => void) => {
                if (!listeners.has(type)) listeners.set(type, new Set());
                listeners.get(type)!.add(fn);
            },
            removeEventListener: (type: string, fn: (event: Event) => void) => {
                listeners.get(type)?.delete(fn);
            },
            dispatchEvent: (event: Event) => {
                for (const fn of listeners.get(event.type) ?? []) {
                    fn(event);
                }
                return true;
            },
        };

        vi.stubGlobal("window", mockWindow);
        try {
            const unsub1 = subscribeSyncedTab("pkg-manager", (value) => {
                received.push(value);
            });
            const unsub2 = subscribeSyncedTab("framework", (value) => {
                otherReceived.push(value);
            });

            writeSyncedTab("pkg-manager", "pnpm");
            expect(readSyncedTab("pkg-manager")).toBe("pnpm");
            expect(received).toEqual(["pnpm"]);
            expect(otherReceived).toEqual([]);

            // Also test cross-tab storage event
            const storageEvent = Object.assign(new Event("storage"), {
                key: "pureform-docs:tab:pkg-manager",
                newValue: "bun",
            });
            mockWindow.dispatchEvent(storageEvent);
            expect(received).toEqual(["pnpm", "bun"]);

            expect(TAB_SYNC_EVENT).toBe("pureform-docs:tab-sync");

            unsub1();
            unsub2();
            writeSyncedTab("pkg-manager", "npm");
            expect(received).toEqual(["pnpm", "bun"]);
        } finally {
            unsubA();
            unsubB();
            vi.unstubAllGlobals();
        }
    });
});
