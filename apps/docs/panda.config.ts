import { defineConfig } from "@pandacss/dev";
import basePreset from "@pandacss/preset-base";
import pandaPreset from "@pandacss/preset-panda";
import typographyPreset from "@pandacss/preset-typography";
import { docsPreset } from "@pureform-docs/preset-panda";
import { compilePreset } from "@pureform/panda-adapter";

import { staticCss } from "./.pureform/panda";
import { PREFIX } from "./pureform.codegen";
import pureformConfig from "./pureform.config.ts";

export const pureformPreset = compilePreset(pureformConfig, {
    name: "pureform",
    prefix: PREFIX,
});

export default defineConfig({
    presets: [
        basePreset,
        pandaPreset,
        typographyPreset(),
        pureformPreset,
        docsPreset(),
    ],
    preflight: true,
    globalCss: {
        "html, body": {
            backgroundColor: "surface",
            color: "onSurface",
        },
    },
    strictPropertyValues: true,
    include: ["./src/**/*.{js,jsx,ts,tsx}"],
    staticCss,
    exclude: [],
    outdir: "./styled-system",
});
