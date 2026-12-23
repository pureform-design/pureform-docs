import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { relative, sep } from "node:path";

import {
    parseGitRemoteUrl,
    type EditSourceProviderOptions,
} from "@pureform-docs/core";

export { resolveEditSource, resolveEditUrl } from "@pureform-docs/core";

export interface GitRepoContext {
    /** Absolute path to the git repository root. */
    readonly repoRoot: string;
    /** POSIX path of `docsDir` relative to `repoRoot` (empty string if equal). */
    readonly docsPrefix: string;
    /** Current git `HEAD` commit SHA, if available. */
    readonly commit?: string | undefined;
    /** Raw `origin` remote URL, if available. */
    readonly remoteUrl?: string | undefined;
    /** Provider config inferred from `origin` remote URL (defaults to `"github"`). */
    readonly inferredEditSource?: EditSourceProviderOptions | undefined;
}

function runGit(args: readonly string[], cwd: string): string | undefined {
    try {
        const out = execFileSync("git", args, {
            cwd,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"],
        }).trim();
        return out || undefined;
    } catch {
        return undefined;
    }
}

/**
 * Verify that `ref` resolves to a valid commit object inside `repoRoot`.
 */
export function verifyGitCommit(repoRoot: string, ref: string): boolean {
    return (
        runGit(["rev-parse", "--verify", `${ref}^{commit}`], repoRoot) !==
        undefined
    );
}

/**
 * Inspect the git repository containing `docsDir` to obtain its root, docs
 * directory prefix, `HEAD` commit SHA, and inferred provider config from the
 * `origin` remote. Returns `undefined` outside a git repository.
 */
export function getGitRepoContext(docsDir: string): GitRepoContext | undefined {
    const repoRoot = runGit(["rev-parse", "--show-toplevel"], docsDir);
    if (!repoRoot) return undefined;

    const rawPrefix = toPosix(relative(repoRoot, docsDir));
    const docsPrefix = rawPrefix === "." ? "" : rawPrefix;
    const commit = runGit(["rev-parse", "HEAD"], docsDir);
    const remoteUrl = runGit(["remote", "get-url", "origin"], docsDir);
    const inferredEditSource = parseGitRemoteUrl(remoteUrl);

    return {
        repoRoot,
        docsPrefix,
        ...(commit ? { commit } : {}),
        ...(remoteUrl ? { remoteUrl } : {}),
        ...(inferredEditSource ? { inferredEditSource } : {}),
    };
}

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
