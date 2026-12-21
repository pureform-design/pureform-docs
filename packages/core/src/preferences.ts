export const TAB_SYNC_EVENT = "pureform-docs:tab-sync";
const STORAGE_PREFIX = "pureform-docs:tab:";

export interface TabSyncDetail {
    readonly groupId: string;
    readonly value: string;
}

export function readSyncedTab(groupId: string): string | undefined {
    if (typeof window === "undefined") return undefined;
    try {
        return (
            window.localStorage.getItem(`${STORAGE_PREFIX}${groupId}`) ??
            undefined
        );
    } catch {
        return undefined;
    }
}

export function writeSyncedTab(groupId: string, value: string): void {
    if (typeof window === "undefined") return;
    try {
        window.localStorage.setItem(`${STORAGE_PREFIX}${groupId}`, value);
    } catch {
        // Ignore storage quota or private-mode restrictions.
    }
    try {
        window.dispatchEvent(
            new CustomEvent<TabSyncDetail>(TAB_SYNC_EVENT, {
                detail: { groupId, value },
            }),
        );
    } catch {
        // Ignore environments without CustomEvent support.
    }
}

export function subscribeSyncedTab(
    groupId: string,
    onChange: (value: string) => void,
): () => void {
    if (typeof window === "undefined") {
        return () => {};
    }

    const storageKey = `${STORAGE_PREFIX}${groupId}`;

    const handleCustom = (event: Event) => {
        const detail = (event as CustomEvent<TabSyncDetail>).detail;
        if (
            detail &&
            detail.groupId === groupId &&
            typeof detail.value === "string"
        ) {
            onChange(detail.value);
        }
    };

    const handleStorage = (event: StorageEvent) => {
        if (event.key === storageKey && typeof event.newValue === "string") {
            onChange(event.newValue);
        }
    };

    window.addEventListener(TAB_SYNC_EVENT, handleCustom);
    window.addEventListener("storage", handleStorage);

    return () => {
        window.removeEventListener(TAB_SYNC_EVENT, handleCustom);
        window.removeEventListener("storage", handleStorage);
    };
}
