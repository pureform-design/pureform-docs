#!/usr/bin/env bun
// Builds the Pureform Docs static site (`apps/docs/dist/client`) for Hatsu's
// Cloudflare Pages publisher, resolving `VITE_SITE_URL` from `RELEASE_CHANNEL`.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

const HATSU_LOCK = "hatsu.config.lock.json";

const CHANNEL_SITE_URLS: Readonly<Record<string, string>> = {
    rc: "https://next.docs.pureform.design",
    stable: "https://docs.pureform.design",
};

function findRoot(from: string): string {
    let dir = from;
    while (!existsSync(join(dir, HATSU_LOCK))) {
        const parent = dirname(dir);
        if (parent === dir) throw new Error(`no ${HATSU_LOCK} above ${from}`);
        dir = parent;
    }
    return dir;
}

const root = findRoot(process.cwd());
const docsDir = join(root, "apps", "docs");
const channel = process.env.RELEASE_CHANNEL;
const siteUrl =
    process.env.VITE_SITE_URL ??
    (channel ? CHANNEL_SITE_URLS[channel] : undefined) ??
    CHANNEL_SITE_URLS.stable;

const env = {
    ...process.env,
    VITE_SITE_URL: siteUrl,
};

console.log(
    `Building @pureform-docs/docs-app (channel=${channel ?? "local"}, VITE_SITE_URL=${siteUrl})...`,
);

for (const args of [
    ["run", "codegen"],
    ["run", "build"],
]) {
    const result = spawnSync("bun", args, {
        cwd: docsDir,
        env,
        stdio: "inherit",
    });
    if (result.status !== 0) {
        process.exit(result.status ?? 1);
    }
}
