import { describe, expect, it } from "vitest";

import {
    createDocsHead,
    createTanStackRouterSolidAdapter,
    parseSplatSlug,
} from "./index";

describe("@pureform-docs/tanstack-router-solid", () => {
    it("re-exports framework-agnostic TanStack Router helpers", () => {
        expect(parseSplatSlug("guides/intro")).toEqual(["guides", "intro"]);
        expect(createDocsHead(undefined, { siteTitle: "Docs" })).toEqual({
            meta: [{ title: "Docs" }],
        });
    });

    it("creates a Solid FrameworkAdapter named tanstack-router-solid", () => {
        const adapter = createTanStackRouterSolidAdapter();
        expect(adapter.name).toBe("tanstack-router-solid");
        expect(typeof adapter.usePathname).toBe("function");
        expect(typeof adapter.useNavigate).toBe("function");
        expect(typeof adapter.Link).toBe("function");
    });
});
