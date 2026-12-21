import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import type { OgFontConfig, OgImageOptions } from "@pureform-docs/core";
import { Resvg } from "@resvg/resvg-js";
import satori, { type Font } from "satori";

export interface OgRenderInput {
    readonly title: string;
    readonly description?: string | undefined;
    readonly section?: string | undefined;
    readonly url?: string | undefined;
}

const DEFAULT_WIDTH = 1200;
const DEFAULT_HEIGHT = 630;
const DEFAULT_ACCENT = "#6366f1";
const DEFAULT_BG = "#09090b";
const DEFAULT_TEXT = "#fafafa";
const DEFAULT_MUTED = "#a1a1aa";

let cachedDefaultFonts: readonly Font[] | undefined;

function loadDefaultFonts(): readonly Font[] {
    if (cachedDefaultFonts) return cachedDefaultFonts;
    const req = createRequire(import.meta.url);
    const regularPath = req.resolve(
        "@fontsource/inter/files/inter-latin-400-normal.woff",
    );
    const boldPath = req.resolve(
        "@fontsource/inter/files/inter-latin-700-normal.woff",
    );

    cachedDefaultFonts = [
        {
            name: "Inter",
            data: readFileSync(regularPath),
            weight: 400,
            style: "normal",
        },
        {
            name: "Inter",
            data: readFileSync(boldPath),
            weight: 700,
            style: "normal",
        },
    ];
    return cachedDefaultFonts;
}

function toSatoriFonts(fonts?: readonly OgFontConfig[]): Font[] {
    if (!fonts || fonts.length === 0) {
        return [...loadDefaultFonts()];
    }
    return fonts.map((font) => ({
        name: font.name,
        data:
            font.data instanceof ArrayBuffer
                ? font.data
                : Buffer.from(
                      font.data.buffer,
                      font.data.byteOffset,
                      font.data.byteLength,
                  ),
        weight: font.weight ?? 400,
        style: font.style ?? "normal",
    }));
}

function truncateText(text: string, maxLength: number): string {
    const trimmed = text.trim();
    if (trimmed.length <= maxLength) return trimmed;
    return `${trimmed.slice(0, maxLength - 1).trimEnd()}…`;
}

/**
 * Renders a documentation Open Graph card to a PNG buffer using Satori + ResVG.
 */
export async function renderOgImagePng(
    input: OgRenderInput,
    options: OgImageOptions = {},
): Promise<Uint8Array> {
    const width = options.width ?? DEFAULT_WIDTH;
    const height = options.height ?? DEFAULT_HEIGHT;
    const accent = options.accentColor ?? DEFAULT_ACCENT;
    const background = options.backgroundColor ?? DEFAULT_BG;
    const textColor = options.textColor ?? DEFAULT_TEXT;
    const mutedColor = options.mutedColor ?? DEFAULT_MUTED;
    const siteName = options.siteName ?? "Documentation";
    const fonts = toSatoriFonts(options.fonts);
    const fontFamily = fonts[0]?.name ?? "Inter";

    const title = truncateText(input.title, 90);
    const description = input.description
        ? truncateText(input.description, 170)
        : undefined;

    const headerChildren: Record<string, unknown>[] = [
        {
            type: "div",
            props: {
                style: {
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                },
                children: [
                    {
                        type: "div",
                        props: {
                            style: {
                                width: "14px",
                                height: "14px",
                                borderRadius: "9999px",
                                backgroundColor: accent,
                            },
                        },
                    },
                    {
                        type: "div",
                        props: {
                            style: {
                                fontSize: "24px",
                                fontWeight: 700,
                                color: textColor,
                                letterSpacing: "-0.01em",
                            },
                            children: siteName,
                        },
                    },
                ],
            },
        },
    ];

    if (input.section) {
        headerChildren.push({
            type: "div",
            props: {
                style: {
                    fontSize: "20px",
                    fontWeight: 400,
                    color: mutedColor,
                    padding: "6px 16px",
                    borderRadius: "9999px",
                    border: `1px solid ${mutedColor}44`,
                },
                children: truncateText(input.section, 40),
            },
        });
    }

    const bodyChildren: Record<string, unknown>[] = [
        {
            type: "div",
            props: {
                style: {
                    fontSize: title.length > 48 ? "52px" : "64px",
                    fontWeight: 700,
                    lineHeight: 1.12,
                    letterSpacing: "-0.03em",
                    color: textColor,
                },
                children: title,
            },
        },
    ];

    if (description) {
        bodyChildren.push({
            type: "div",
            props: {
                style: {
                    fontSize: "28px",
                    fontWeight: 400,
                    lineHeight: 1.45,
                    color: mutedColor,
                    maxWidth: "960px",
                },
                children: description,
            },
        });
    }

    const tree = {
        type: "div",
        props: {
            style: {
                width: `${width}px`,
                height: `${height}px`,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                backgroundColor: background,
                fontFamily,
                position: "relative",
                padding: "64px 72px",
                borderTop: `8px solid ${accent}`,
            },
            children: [
                {
                    type: "div",
                    props: {
                        style: {
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            width: "100%",
                        },
                        children: headerChildren,
                    },
                },
                {
                    type: "div",
                    props: {
                        style: {
                            display: "flex",
                            flexDirection: "column",
                            gap: "24px",
                        },
                        children: bodyChildren,
                    },
                },
                {
                    type: "div",
                    props: {
                        style: {
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            width: "100%",
                            fontSize: "20px",
                            color: mutedColor,
                        },
                        children: input.url ?? "",
                    },
                },
            ],
        },
    };

    const svg = await satori(tree as unknown as Parameters<typeof satori>[0], {
        width,
        height,
        fonts,
    });

    const resvg = new Resvg(svg, {
        fitTo: {
            mode: "width",
            value: width,
        },
    });
    const pngData = resvg.render();
    return pngData.asPng();
}
