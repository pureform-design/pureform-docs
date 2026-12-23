export type BuiltinEditSourceProviderId =
    | "github"
    | "gitlab"
    | "bitbucket"
    | "gitea"
    | "forgejo"
    | "codeberg"
    | "azure-devops";

export interface EditSourceContext {
    /** POSIX path relative to the docs root, e.g. `"guides/routing.mdx"`. */
    readonly filePath: string;
    /** Optional directory prefix within the repository, e.g. `"apps/docs/content/docs"`. */
    readonly dir?: string | undefined;
    readonly owner?: string | undefined;
    readonly repo?: string | undefined;
    readonly branch?: string | undefined;
    readonly host?: string | undefined;
    /** Project name for hosts that require one (e.g. Azure DevOps). */
    readonly project?: string | undefined;
}

export interface EditSourceFileContext {
    /** Repository-relative POSIX file path, e.g. `"packages/core/src/source.ts"`. */
    readonly path: string;
    /** Optional line number or range, e.g. `"42"` or `"120-165"`. */
    readonly lines?: string | undefined;
    readonly owner?: string | undefined;
    readonly repo?: string | undefined;
    /** Branch, tag, or fallback ref (defaults to `"main"`). */
    readonly branch?: string | undefined;
    /** Canonical git commit SHA or ref to pin the source link to (takes precedence over `branch`). */
    readonly ref?: string | undefined;
    /** Whether `ref` is a commit SHA (inferred automatically for 7–40 hex SHAs). */
    readonly isCommit?: boolean | undefined;
    readonly host?: string | undefined;
    /** Project name for hosts that require one (e.g. Azure DevOps). */
    readonly project?: string | undefined;
}

export interface EditSourceProviderPreset {
    readonly id: string;
    /** Default footer link label, e.g. `"Edit on GitHub"`. */
    readonly label: string;
    /** Default LLM action menu label, e.g. `"Open in GitHub"`. */
    readonly openLabel?: string | undefined;
    /** Optional icon identifier resolved by the UI. Defaults to `id`. */
    readonly icon?: string | undefined;
    /** Build the edit URL for a docs page. */
    readonly buildUrl: (context: EditSourceContext) => string | undefined;
    /** Optional builder for viewing a repository source file (used by `<CodeCite>`). */
    readonly buildSourceFileUrl?:
        | ((context: EditSourceFileContext) => string | undefined)
        | undefined;
}

export interface EditSourceBaseUrlOptions {
    /** Base URL prefix prepended to each page's relative `filePath`. */
    readonly baseUrl: string;
    /** Optional custom footer link label (defaults to `"Edit this page"`). */
    readonly label?: string | undefined;
    /** Optional custom LLM actions menu label (e.g. `"Open in GitLab"`). */
    readonly openLabel?: string | undefined;
    /** Optional provider identifier used for UI icons and labels. */
    readonly provider?: string | undefined;
}

export interface EditSourceProviderOptions {
    /** Built-in provider ID or custom provider preset. Defaults to `"github"`. */
    readonly provider?:
        | BuiltinEditSourceProviderId
        | EditSourceProviderPreset
        | undefined;
    readonly owner?: string | undefined;
    readonly repo?: string | undefined;
    /** Branch, tag, or commit ref (defaults to `"main"`). */
    readonly branch?: string | undefined;
    /** Optional commit SHA for canonical source-file links (overrides `branch` in `<CodeCite>`). */
    readonly commit?: string | undefined;
    /** Directory prefix inside the repository where docs live, e.g. `"apps/docs/content/docs"`. */
    readonly dir?: string | undefined;
    /** Custom hostname for self-hosted instances, e.g. `"git.company.com"`. */
    readonly host?: string | undefined;
    /** Project name for providers that require one (e.g. Azure DevOps). */
    readonly project?: string | undefined;
    /** Override the default footer link label (e.g. `"Suggest an edit"`). */
    readonly label?: string | undefined;
    /** Override the default LLM actions menu label (e.g. `"Open in GitLab"`). */
    readonly openLabel?: string | undefined;
}

export type EditSourceConfig =
    | string
    | EditSourceBaseUrlOptions
    | EditSourceProviderOptions
    | ((filePath: string) => string | undefined);

export interface ResolvedEditSource {
    readonly url: string;
    readonly label?: string | undefined;
    readonly openLabel?: string | undefined;
    readonly provider?: string | undefined;
}

function normalizeHost(host: string): string {
    const trimmed = host.trim().replace(/\/+$/, "");
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
}

function joinRepoPath(dir: string | undefined, filePath: string): string {
    const cleanFile = filePath.replace(/^\/+/, "");
    const cleanDir = dir?.replace(/^\/+|\/+$/g, "");
    return cleanDir ? `${cleanDir}/${cleanFile}` : cleanFile;
}

function parseLineRange(
    lines: string | undefined,
): { readonly start: number; readonly end?: number | undefined } | undefined {
    if (!lines) return undefined;
    const match = /^L?(\d+)(?:\s*[-:]\s*L?(\d+))?$/i.exec(lines.trim());
    if (!match?.[1]) return undefined;
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : undefined;
    if (!Number.isFinite(start)) return undefined;
    return end !== undefined && Number.isFinite(end)
        ? { start, end }
        : { start };
}

function formatStandardLineAnchor(
    lines: string | undefined,
    prefix = "L",
    separator = "-L",
): string {
    const range = parseLineRange(lines);
    if (!range) return "";
    if (range.end !== undefined && range.end !== range.start) {
        return `#${prefix}${range.start}${separator}${range.end}`;
    }
    return `#${prefix}${range.start}`;
}

const COMMIT_SHA_RE = /^[0-9a-f]{7,40}$/i;

function resolveFileRef(context: EditSourceFileContext): {
    readonly ref: string;
    readonly isCommit: boolean;
} {
    const ref = context.ref?.trim() || context.branch?.trim() || "main";
    const isCommit = context.isCommit ?? COMMIT_SHA_RE.test(ref);
    return { ref, isCommit };
}

function buildGiteaFamilyPreset(
    id: "gitea" | "forgejo" | "codeberg",
    displayName: string,
    defaultHost?: string,
): EditSourceProviderPreset {
    return {
        id,
        label: `Edit on ${displayName}`,
        openLabel: `Open in ${displayName}`,
        icon: id,
        buildUrl: ({ owner, repo, branch = "main", dir, filePath, host }) => {
            const resolvedHost = host ?? defaultHost;
            if (!resolvedHost || !owner || !repo) return undefined;
            const path = joinRepoPath(dir, filePath);
            return `${normalizeHost(resolvedHost)}/${owner}/${repo}/_edit/${branch}/${path}`;
        },
        buildSourceFileUrl: (ctx) => {
            const { owner, repo, path, lines, host } = ctx;
            const resolvedHost = host ?? defaultHost;
            if (!resolvedHost || !owner || !repo) return undefined;
            const { ref, isCommit } = resolveFileRef(ctx);
            const cleanPath = path.replace(/^\/+/, "");
            const segment = isCommit ? "commit" : "branch";
            return `${normalizeHost(resolvedHost)}/${owner}/${repo}/src/${segment}/${ref}/${cleanPath}${formatStandardLineAnchor(lines)}`;
        },
    };
}

export const EDIT_SOURCE_PROVIDERS: Readonly<
    Record<BuiltinEditSourceProviderId, EditSourceProviderPreset>
> = {
    github: {
        id: "github",
        label: "Edit on GitHub",
        openLabel: "Open in GitHub",
        icon: "github",
        buildUrl: ({
            owner,
            repo,
            branch = "main",
            dir,
            filePath,
            host = "github.com",
        }) => {
            if (!owner || !repo) return undefined;
            const path = joinRepoPath(dir, filePath);
            return `${normalizeHost(host)}/${owner}/${repo}/edit/${branch}/${path}`;
        },
        buildSourceFileUrl: (ctx) => {
            const { owner, repo, path, lines, host = "github.com" } = ctx;
            if (!owner || !repo) return undefined;
            const { ref } = resolveFileRef(ctx);
            const cleanPath = path.replace(/^\/+/, "");
            return `${normalizeHost(host)}/${owner}/${repo}/blob/${ref}/${cleanPath}${formatStandardLineAnchor(lines)}`;
        },
    },
    gitlab: {
        id: "gitlab",
        label: "Edit on GitLab",
        openLabel: "Open in GitLab",
        icon: "gitlab",
        buildUrl: ({
            owner,
            repo,
            branch = "main",
            dir,
            filePath,
            host = "gitlab.com",
        }) => {
            if (!owner || !repo) return undefined;
            const path = joinRepoPath(dir, filePath);
            return `${normalizeHost(host)}/${owner}/${repo}/-/edit/${branch}/${path}`;
        },
        buildSourceFileUrl: (ctx) => {
            const { owner, repo, path, lines, host = "gitlab.com" } = ctx;
            if (!owner || !repo) return undefined;
            const { ref } = resolveFileRef(ctx);
            const cleanPath = path.replace(/^\/+/, "");
            return `${normalizeHost(host)}/${owner}/${repo}/-/blob/${ref}/${cleanPath}${formatStandardLineAnchor(lines, "L", "-")}`;
        },
    },
    bitbucket: {
        id: "bitbucket",
        label: "Edit on Bitbucket",
        openLabel: "Open in Bitbucket",
        icon: "bitbucket",
        buildUrl: ({
            owner,
            repo,
            branch = "main",
            dir,
            filePath,
            host = "bitbucket.org",
        }) => {
            if (!owner || !repo) return undefined;
            const path = joinRepoPath(dir, filePath);
            return `${normalizeHost(host)}/${owner}/${repo}/src/${branch}/${path}?mode=edit`;
        },
        buildSourceFileUrl: (ctx) => {
            const { owner, repo, path, lines, host = "bitbucket.org" } = ctx;
            if (!owner || !repo) return undefined;
            const { ref } = resolveFileRef(ctx);
            const cleanPath = path.replace(/^\/+/, "");
            const range = parseLineRange(lines);
            const anchor = range
                ? range.end !== undefined && range.end !== range.start
                    ? `#lines-${range.start}:${range.end}`
                    : `#lines-${range.start}`
                : "";
            return `${normalizeHost(host)}/${owner}/${repo}/src/${ref}/${cleanPath}${anchor}`;
        },
    },
    gitea: buildGiteaFamilyPreset("gitea", "Gitea"),
    forgejo: buildGiteaFamilyPreset("forgejo", "Forgejo"),
    codeberg: buildGiteaFamilyPreset("codeberg", "Codeberg", "codeberg.org"),
    "azure-devops": {
        id: "azure-devops",
        label: "Edit in Azure DevOps",
        openLabel: "Open in Azure DevOps",
        icon: "azure-devops",
        buildUrl: ({
            owner,
            project,
            repo,
            branch = "main",
            dir,
            filePath,
            host = "dev.azure.com",
        }) => {
            if (!owner || !repo) return undefined;
            const resolvedProject = project ?? repo;
            const path = `/${joinRepoPath(dir, filePath)}`;
            const params = new URLSearchParams({
                path,
                version: `GB${branch}`,
                _a: "edit",
            });
            return `${normalizeHost(host)}/${owner}/${resolvedProject}/_git/${repo}?${params.toString()}`;
        },
        buildSourceFileUrl: (ctx) => {
            const {
                owner,
                project,
                repo,
                path,
                lines,
                host = "dev.azure.com",
            } = ctx;
            if (!owner || !repo) return undefined;
            const { ref, isCommit } = resolveFileRef(ctx);
            const resolvedProject = project ?? repo;
            const cleanPath = `/${path.replace(/^\/+/, "")}`;
            const params = new URLSearchParams({
                path: cleanPath,
                version: `${isCommit ? "GC" : "GB"}${ref}`,
            });
            const range = parseLineRange(lines);
            if (range) {
                params.set("line", String(range.start));
                if (range.end !== undefined) {
                    params.set("lineEnd", String(range.end));
                }
            }
            return `${normalizeHost(host)}/${owner}/${resolvedProject}/_git/${repo}?${params.toString()}`;
        },
    },
};

function isProviderOptions(
    config: EditSourceConfig,
): config is EditSourceProviderOptions {
    return (
        typeof config === "object" &&
        config !== null &&
        !("baseUrl" in config) &&
        ("provider" in config || ("owner" in config && "repo" in config))
    );
}

/**
 * Infer a built-in provider ID from a source URL hostname when not explicitly configured.
 */
export function inferEditSourceProvider(
    url: string | undefined,
): BuiltinEditSourceProviderId | undefined {
    if (!url) return undefined;
    try {
        const hostname = new URL(url).hostname.toLowerCase();
        if (hostname === "github.com" || hostname.endsWith(".github.com")) {
            return "github";
        }
        if (hostname === "gitlab.com" || hostname.endsWith(".gitlab.com")) {
            return "gitlab";
        }
        if (
            hostname === "bitbucket.org" ||
            hostname.endsWith(".bitbucket.org")
        ) {
            return "bitbucket";
        }
        if (hostname === "codeberg.org") {
            return "codeberg";
        }
        if (
            hostname === "dev.azure.com" ||
            hostname.endsWith(".visualstudio.com")
        ) {
            return "azure-devops";
        }
    } catch {
        return undefined;
    }
    return undefined;
}

function getPreset(
    provider:
        | BuiltinEditSourceProviderId
        | EditSourceProviderPreset
        | undefined,
): EditSourceProviderPreset | undefined {
    const resolved = provider ?? "github";
    if (typeof resolved === "string") {
        return Object.hasOwn(EDIT_SOURCE_PROVIDERS, resolved)
            ? EDIT_SOURCE_PROVIDERS[resolved]
            : undefined;
    }
    return resolved;
}

/**
 * Parse a git remote URL (SSH or HTTPS) into provider-based `EditSourceProviderOptions`.
 * Defaults to `"github"` when the hostname matches GitHub or is unrecognized.
 */
export function parseGitRemoteUrl(
    remoteUrl: string | undefined,
): EditSourceProviderOptions | undefined {
    if (!remoteUrl) return undefined;
    const trimmed = remoteUrl.trim();
    if (!trimmed) return undefined;

    let hostname: string | undefined;
    let pathname: string | undefined;

    // SCP-style SSH URL: git@github.com:owner/repo.git
    const scpMatch = /^(?:[^@/\s]+@)?([^:/\s]+):(.+)$/.exec(trimmed);
    if (scpMatch?.[1] && scpMatch[2] && !trimmed.includes("://")) {
        hostname = scpMatch[1].toLowerCase();
        pathname = `/${scpMatch[2]}`;
    } else {
        try {
            const parsed = new URL(trimmed);
            hostname = parsed.hostname.toLowerCase();
            pathname = parsed.pathname;
        } catch {
            return undefined;
        }
    }

    if (!hostname || !pathname) return undefined;
    const cleanPath = pathname.replace(/^\/+|\/+$/g, "").replace(/\.git$/i, "");
    const segments = cleanPath.split("/").filter(Boolean);
    if (segments.length < 2) return undefined;

    // Azure DevOps: dev.azure.com/{org}/{project}/_git/{repo}
    if (
        hostname === "dev.azure.com" ||
        hostname.endsWith(".visualstudio.com")
    ) {
        const gitIdx = segments.indexOf("_git");
        if (gitIdx >= 1 && segments[gitIdx + 1]) {
            return {
                provider: "azure-devops",
                host: hostname,
                owner: segments[0],
                project: gitIdx >= 2 ? segments[1] : segments[gitIdx + 1],
                repo: segments[gitIdx + 1],
            };
        }
    }

    const inferred = inferEditSourceProvider(`https://${hostname}`) ?? "github";
    const repo = segments[segments.length - 1];
    const owner = segments.slice(0, -1).join("/");
    if (!owner || !repo) return undefined;

    return {
        provider: inferred,
        host: hostname,
        owner,
        repo,
    };
}

function parseProviderFromEditBaseUrl(
    baseUrl: string,
    explicitProvider?: string,
): EditSourceProviderOptions | undefined {
    try {
        const parsed = new URL(baseUrl);
        const hostname = parsed.hostname.toLowerCase();
        const segments = parsed.pathname.split("/").filter(Boolean);
        const providerId = (explicitProvider ??
            inferEditSourceProvider(baseUrl)) as
            | BuiltinEditSourceProviderId
            | undefined;

        if (!providerId || !Object.hasOwn(EDIT_SOURCE_PROVIDERS, providerId)) {
            return undefined;
        }

        if (providerId === "github") {
            const editIdx = segments.indexOf("edit");
            if (editIdx >= 2 && segments[editIdx + 1]) {
                return {
                    provider: "github",
                    host: hostname,
                    owner: segments[0],
                    repo: segments[1],
                    branch: segments[editIdx + 1],
                };
            }
        } else if (providerId === "gitlab") {
            const dashIdx = segments.indexOf("-");
            if (
                dashIdx >= 2 &&
                segments[dashIdx + 1] === "edit" &&
                segments[dashIdx + 2]
            ) {
                return {
                    provider: "gitlab",
                    host: hostname,
                    owner: segments.slice(0, dashIdx - 1).join("/"),
                    repo: segments[dashIdx - 1],
                    branch: segments[dashIdx + 2],
                };
            }
        } else if (providerId === "bitbucket") {
            const srcIdx = segments.indexOf("src");
            if (srcIdx >= 2 && segments[srcIdx + 1]) {
                return {
                    provider: "bitbucket",
                    host: hostname,
                    owner: segments[0],
                    repo: segments[1],
                    branch: segments[srcIdx + 1],
                };
            }
        } else if (
            providerId === "codeberg" ||
            providerId === "gitea" ||
            providerId === "forgejo"
        ) {
            const editIdx = segments.indexOf("_edit");
            if (editIdx >= 2 && segments[editIdx + 1]) {
                return {
                    provider: providerId,
                    host: hostname,
                    owner: segments[0],
                    repo: segments[1],
                    branch: segments[editIdx + 1],
                };
            }
        }
    } catch {
        return undefined;
    }
    return undefined;
}

/**
 * Resolve an edit source URL and optional UI metadata (label, openLabel, provider)
 * from `EditSourceConfig` and a docs-relative `filePath`.
 */
export function resolveEditSource(
    filePath: string,
    config: EditSourceConfig | undefined,
): ResolvedEditSource | undefined {
    if (!config) return undefined;

    if (typeof config === "function") {
        const url = config(filePath);
        if (!url) return undefined;
        const inferred = inferEditSourceProvider(url);
        const preset = inferred ? EDIT_SOURCE_PROVIDERS[inferred] : undefined;
        return {
            url,
            ...(preset
                ? {
                      label: preset.label,
                      openLabel: preset.openLabel,
                      provider: preset.id,
                  }
                : {}),
        };
    }

    if (typeof config === "string") {
        if (!config) return undefined;
        const url = `${config.replace(/\/+$/, "")}/${filePath.replace(/^\/+/, "")}`;
        const inferred = inferEditSourceProvider(url);
        const preset = inferred ? EDIT_SOURCE_PROVIDERS[inferred] : undefined;
        return {
            url,
            ...(preset
                ? {
                      label: preset.label,
                      openLabel: preset.openLabel,
                      provider: preset.id,
                  }
                : {}),
        };
    }

    if (isProviderOptions(config)) {
        const preset = getPreset(config.provider);
        if (!preset) return undefined;
        const url = preset.buildUrl({
            filePath,
            dir: config.dir,
            owner: config.owner,
            repo: config.repo,
            branch: config.branch,
            host: config.host,
            project: config.project,
        });
        if (!url) return undefined;
        return {
            url,
            label: config.label ?? preset.label,
            openLabel: config.openLabel ?? preset.openLabel,
            provider: preset.id,
        };
    }

    if (!config.baseUrl) return undefined;
    const url = `${config.baseUrl.replace(/\/+$/, "")}/${filePath.replace(/^\/+/, "")}`;
    const providerId = config.provider ?? inferEditSourceProvider(url);
    const preset =
        providerId && Object.hasOwn(EDIT_SOURCE_PROVIDERS, providerId)
            ? EDIT_SOURCE_PROVIDERS[providerId as BuiltinEditSourceProviderId]
            : undefined;
    return {
        url,
        label: config.label ?? preset?.label,
        openLabel: config.openLabel ?? preset?.openLabel,
        provider: providerId,
    };
}

/**
 * Convenience helper returning only the resolved edit URL string.
 */
export function resolveEditUrl(
    filePath: string,
    config: EditSourceConfig | undefined,
): string | undefined {
    return resolveEditSource(filePath, config)?.url;
}

export interface ResolveSourceFileUrlOptions {
    /** Canonical commit SHA or ref overriding `branch` (e.g. from `git rev-parse HEAD`). */
    readonly ref?: string | undefined;
    /** Explicitly mark whether `ref` is a commit SHA. */
    readonly isCommit?: boolean | undefined;
}

/**
 * Resolve a canonical repository source file URL (for `<CodeCite path="..." lines="..." />`)
 * using the configured `EditSourceConfig` (provider object or recognizable edit base URL)
 * and optional commit SHA pinning.
 */
export function resolveSourceFileUrl(
    path: string,
    lines: string | undefined,
    config: EditSourceConfig | undefined,
    options: ResolveSourceFileUrlOptions = {},
): string | undefined {
    if (!config) return undefined;

    let providerConfig: EditSourceProviderOptions | undefined;
    if (isProviderOptions(config)) {
        providerConfig = config;
    } else if (typeof config === "string") {
        providerConfig = parseProviderFromEditBaseUrl(config);
    } else if (typeof config === "object" && "baseUrl" in config) {
        providerConfig = parseProviderFromEditBaseUrl(
            config.baseUrl,
            config.provider,
        );
    }

    if (!providerConfig) return undefined;
    const preset = getPreset(providerConfig.provider);
    if (!preset?.buildSourceFileUrl) return undefined;
    return preset.buildSourceFileUrl({
        path,
        lines,
        owner: providerConfig.owner,
        repo: providerConfig.repo,
        branch: providerConfig.branch,
        ref: options.ref ?? providerConfig.commit,
        isCommit: options.isCommit,
        host: providerConfig.host,
        project: providerConfig.project,
    });
}
