import { describe, expect, it } from "vitest";

import {
    createDocsHead,
    createTanStackStartSolidAdapter,
    parseSplatSlug,
} from "./index";

describe("@pureform-docs/tanstack-start-solid", () => {
    it("re-exports framework-agnostic TanStack Start helpers", () => {
        expect(parseSplatSlug("guides/intro")).toEqual(["guides", "intro"]);
        expect(createDocsHead(undefined, { siteTitle: "Docs" })).toEqual({
            meta: [{ title: "Docs" }],
        });
    });

    it("creates a Solid FrameworkAdapter named tanstack-start-solid", () => {
        const adapter = createTanStackStartSolidAdapter();
        expect(adapter.name).toBe("tanstack-start-solid");
        expect(typeof adapter.usePathname).toBe("function");
        expect(typeof adapter.useNavigate).toBe("function");
        expect(typeof adapter.Link).toBe("function");
    });
});
