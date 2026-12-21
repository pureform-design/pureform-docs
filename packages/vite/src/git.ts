import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { relative, sep } from "node:path";

import type { EditLinkConfig } from "@pureform-docs/core";

function toPosix(p: string): string {
    return p.split(sep).join("/");
}

/**
 * Parses `git log --format=%x00%cI --name-only` output into a map from
 * docs-relative POSIX file path to its latest commit ISO 8601 timestamp.
 */
export function parseGitLogTimestamps(
    output: string,
    docsPrefixFromRepoRoot: string,
): ReadonlyMap<string, string> {
    const timestamps = new Map<string, string>();
    const prefix = docsPrefixFromRepoRoot
        ? `${docsPrefixFromRepoRoot.replace(/\/+$/, "")}/`
        : "";

    const records = output.split("\0");
    for (const record of records) {
        const trimmed = record.trim();
        if (!trimmed) continue;
        const lines = trimmed.split(/\r?\n/);
        const timestamp = lines[0]?.trim();
        if (!timestamp) continue;

        for (let i = 1; i < lines.length; i++) {
            const rawFile = lines[i]?.trim();
            if (!rawFile) continue;
            const posixFile = rawFile.replace(/\\/g, "/");
            if (prefix && !posixFile.startsWith(prefix)) continue;
            const rel = prefix ? posixFile.slice(prefix.length) : posixFile;
            if (rel && !timestamps.has(rel)) {
                timestamps.set(rel, timestamp);
            }
        }
    }

    return timestamps;
}

/**
 * Computes git last-modified ISO timestamps for all files under `docsDir` in a
 * single `git log` invocation. Returns an empty map if git is unavailable or
 * `docsDir` is outside a git repository.
 */
export function getGitLastModifiedMap(
    docsDir: string,
): ReadonlyMap<string, string> {
    try {
        const repoRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], {
            cwd: docsDir,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"],
        }).trim();

        if (!repoRoot) return new Map();

        const docsPrefix = toPosix(relative(repoRoot, docsDir));
        const logOutput = execFileSync(
            "git",
            ["log", "--format=%x00%cI", "--name-only", "--", "."],
            {
                cwd: docsDir,
                encoding: "utf8",
                stdio: ["ignore", "pipe", "ignore"],
                maxBuffer: 16 * 1024 * 1024,
            },
        );

        return parseGitLogTimestamps(
            logOutput,
            docsPrefix === "." ? "" : docsPrefix,
        );
    } catch {
        return new Map();
    }
}

/** Reads a file's filesystem `mtime` as an ISO 8601 string, or `undefined` on error. */
export function getFsLastModified(absolutePath: string): string | undefined {
    try {
        return statSync(absolutePath).mtime.toISOString();
    } catch {
        return undefined;
    }
}

/** Builds an "Edit this page" URL from `editLink` config and a docs-relative `filePath`. */
export function resolveEditUrl(
    filePath: string,
    editLink: EditLinkConfig | undefined,
): string | undefined {
    if (!editLink) return undefined;
    if (typeof editLink === "function") {
        return editLink(filePath);
    }
    const base = typeof editLink === "string" ? editLink : editLink.baseUrl;
    if (!base) return undefined;
    return `${base.replace(/\/+$/, "")}/${filePath.replace(/^\/+/, "")}`;
}
