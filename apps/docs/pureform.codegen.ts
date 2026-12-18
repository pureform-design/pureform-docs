import type { PureformPluginOptions } from "@pureform/bundler";
import type { PandaCodegenOptions } from "@pureform/panda-adapter/codegen";

export const PREFIX = "pf";

export const codegen = {
    target: "panda",
    options: { prefix: PREFIX },
} satisfies PureformPluginOptions<PandaCodegenOptions>;
