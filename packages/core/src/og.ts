import { normalizeUrl } from "./nav.js";

export interface OgFontConfig {
    readonly name: string;
    readonly data: Uint8Array | ArrayBuffer;
    readonly weight?:
        | 100
        | 200
        | 300
        | 400
        | 500
        | 600
        | 700
        | 800
        | 900
        | undefined;
    readonly style?: "normal" | "italic" | undefined;
}

export interface OgImageOptions {
    /** Output directory prefix inside the bundle (default: `"og"`, emitting `/og/<page>.png`). */
    readonly outputDir?: string | undefined;
    /** Site name rendered in the OG card header badge. */
    readonly siteName?: string | undefined;
    /** Accent color for the top stripe and eyebrow badge (default: `"#6366f1"`). */
    readonly accentColor?: string | undefined;
    /** Card background color (default: `"#09090b"`). */
    readonly backgroundColor?: string | undefined;
    /** Primary title color (default: `"#fafafa"`). */
    readonly textColor?: string | undefined;
    /** Secondary description/eyebrow color (default: `"#a1a1aa"`). */
    readonly mutedColor?: string | undefined;
    /** Image width in pixels (default: `1200`). */
    readonly width?: number | undefined;
    /** Image height in pixels (default: `630`). */
    readonly height?: number | undefined;
    /** Optional custom fonts passed directly to Satori. Defaults to bundled Inter regular + bold. */
    readonly fonts?: readonly OgFontConfig[] | undefined;
}

/**
 * Computes the public URL path for a generated OG PNG image from a page URL.
 *
 * Example: `resolveOgImagePath("/docs/getting-started", "og")` -> `"/og/docs/getting-started.png"`.
 */
export function resolveOgImagePath(pageUrl: string, outputDir = "og"): string {
    const cleanDir = outputDir.replace(/^\/+|\/+$/g, "") || "og";
    const cleanPage = normalizeUrl(pageUrl).replace(/^\/+/, "");
    const stem = cleanPage.length > 0 ? cleanPage : "index";
    return `/${cleanDir}/${stem}.png`;
}
