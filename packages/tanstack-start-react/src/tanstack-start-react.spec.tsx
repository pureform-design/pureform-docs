import { describe, expect, it } from "vitest";

import {
    createDocsHead,
    createTanStackStartReactAdapter,
    parseSplatSlug,
} from "./index";

describe("@pureform-docs/tanstack-start-react", () => {
    it("re-exports framework-agnostic TanStack Start helpers", () => {
        expect(parseSplatSlug("guides/intro")).toEqual(["guides", "intro"]);
        expect(createDocsHead(undefined, { siteTitle: "Docs" })).toEqual({
            meta: [{ title: "Docs" }],
        });
    });

    it("creates a React FrameworkAdapter named tanstack-start-react", () => {
        const adapter = createTanStackStartReactAdapter();
        expect(adapter.name).toBe("tanstack-start-react");
        expect(typeof adapter.usePathname).toBe("function");
        expect(typeof adapter.useNavigate).toBe("function");
        expect(typeof adapter.Link).toBe("function");
    });
});
