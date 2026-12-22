import { describe, expect, it } from "vitest";

import {
    createDocsHead,
    createTanStackRouterReactAdapter,
    parseSplatSlug,
} from "./index";

describe("@pureform-docs/tanstack-router-react", () => {
    it("re-exports framework-agnostic TanStack Router helpers", () => {
        expect(parseSplatSlug("guides/intro")).toEqual(["guides", "intro"]);
        expect(createDocsHead(undefined, { siteTitle: "Docs" })).toEqual({
            meta: [{ title: "Docs" }],
        });
    });

    it("creates a React FrameworkAdapter named tanstack-router-react", () => {
        const adapter = createTanStackRouterReactAdapter();
        expect(adapter.name).toBe("tanstack-router-react");
        expect(typeof adapter.usePathname).toBe("function");
        expect(typeof adapter.useNavigate).toBe("function");
        expect(typeof adapter.Link).toBe("function");
    });
});
