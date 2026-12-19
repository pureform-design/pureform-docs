import type { PureformPluginOptions } from "@pureform/bundler";
import type { CssCodegenOptions } from "@pureform/css-adapter/codegen";

export const codegen = {
    target: "css",
    options: { prefix: "pf", classPrefix: "pf" },
    imports: { allow: ["@pureform-docs/preset"] },
    prune: false,
} satisfies PureformPluginOptions<CssCodegenOptions>;
