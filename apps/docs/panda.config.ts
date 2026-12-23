import { defineConfig } from "@pandacss/dev";
import basePreset from "@pandacss/preset-base";
import pandaPreset from "@pandacss/preset-panda";
import typographyPreset from "@pandacss/preset-typography";
import { compilePreset } from "@pureform/panda-adapter";

import { staticCss } from "./.pureform/panda";
import { PREFIX } from "./pureform.codegen";
import pureformConfig from "./pureform.config.ts";

export const pureformPreset = compilePreset(pureformConfig, {
    name: "pureform",
    prefix: PREFIX,
    reset: false,
});

export default defineConfig({
    presets: [basePreset, pandaPreset, typographyPreset(), pureformPreset],
    preflight: true,
    theme: {
        extend: {
            keyframes: {
                pfFadeUp: {
                    "0%": {
                        opacity: "0",
                        transform: "translate3d(0, 8px, 0)",
                    },
                    "100%": {
                        opacity: "1",
                        transform: "translate3d(0, 0, 0)",
                    },
                },
                pfBeamX: {
                    "0%": {
                        transform: "translate3d(-100%, 0, 0)",
                        opacity: "0",
                    },
                    "12%": {
                        opacity: "0.55",
                    },
                    "88%": {
                        opacity: "0.55",
                    },
                    "100%": {
                        transform: "translate3d(100vw, 0, 0)",
                        opacity: "0",
                    },
                },
            },
        },
    },
    globalCss: {
        "html, body": {
            minHeight: "100dvh",
            backgroundColor: "surface",
            color: "onSurface",
            overflowX: "clip",
        },
        "pre, table": {
            maxWidth: "100%",
            overflowX: "auto",
        },
        "img, video": {
            maxWidth: "100%",
            height: "auto",
        },
    },
    strictPropertyValues: true,
    include: ["./src/**/*.{js,jsx,ts,tsx}"],
    staticCss,
    exclude: [],
    outdir: "./styled-system",
});
