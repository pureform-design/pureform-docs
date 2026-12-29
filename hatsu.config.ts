import { defineConfig } from "@hatsu-js/config";
import { githubActions } from "@hatsu-js/presets";

const CORE_NPM_PACKAGES = [
    { name: "@pureform-docs/core", dir: "packages/core" },
    { name: "@pureform-docs/vite", dir: "packages/vite" },
    { name: "@pureform-docs/ai", dir: "packages/ai" },
    { name: "@pureform-docs/typescript", dir: "packages/typescript" },
    { name: "@pureform-docs/search-orama", dir: "packages/search-orama" },
    {
        name: "@pureform-docs/search-minisearch",
        dir: "packages/search-minisearch",
    },
    {
        name: "@pureform-docs/search-transformers",
        dir: "packages/search-transformers",
    },
    { name: "@pureform-docs/solid", dir: "packages/solid" },
    { name: "@pureform-docs/solid-web", dir: "packages/solid-web" },
    { name: "@pureform-docs/react", dir: "packages/react" },
    { name: "@pureform-docs/react-web", dir: "packages/react-web" },
    { name: "@pureform-docs/solid-start", dir: "packages/solid-start" },
    { name: "@pureform-docs/preset", dir: "packages/preset" },
    { name: "@pureform-docs/tanstack-router", dir: "packages/tanstack-router" },
    {
        name: "@pureform-docs/tanstack-router-react",
        dir: "packages/tanstack-router-react",
    },
    {
        name: "@pureform-docs/tanstack-router-solid",
        dir: "packages/tanstack-router-solid",
    },
    { name: "@pureform-docs/tanstack-start", dir: "packages/tanstack-start" },
    // @anchor:new-core-npm-package
] as const;

const INDEPENDENT_NPM_GROUPS = [
    // @anchor:new-independent-npm-package
] as const;

const npmTargets = (tag: string) => ({
    ...(CORE_NPM_PACKAGES.length > 0 ? { npm: { tag } } : {}),
    ...Object.fromEntries(
        INDEPENDENT_NPM_GROUPS.map((entry: { id: string }) => [
            entry.id,
            { tag },
        ]),
    ),
});

export default defineConfig(githubActions(), {
    repository: {
        forge: "github",
        owner: "pureform-design",
        name: "pureform-docs",
        baseBranch: "main",
    },
    engine: {
        adapter: "git-cliff",
    },
    channels: [
        {
            name: "rc",
            rank: 1,
            preRelease: "-rc.N",
            supports: ["major", "minor", "patch"],
            targets: {
                ...npmTargets("next"),
                "cloudflare-pages": { exact: false, tag: "next" },
                "github-release": { exact: true },
            },
        },
        {
            name: "stable",
            rank: 2,
            supports: ["major", "minor", "patch"],
            targets: {
                ...npmTargets("latest"),
                "cloudflare-pages": { exact: false, tag: "latest" },
                "github-release": { exact: true },
            },
        },
    ],
    versioning: {
        groups: {
            core: {
                role: "driver",
                versionSource: "package.json",
                trigger: {
                    from: "paths",
                    include: [
                        "packages/core/**",
                        "packages/vite/**",
                        "packages/ai/**",
                        "packages/typescript/**",
                        "packages/search-orama/**",
                        "packages/search-minisearch/**",
                        "packages/search-transformers/**",
                        "packages/solid/**",
                        "packages/solid-web/**",
                        "packages/react/**",
                        "packages/react-web/**",
                        "packages/solid-start/**",
                        "packages/tanstack-router/**",
                        "packages/tanstack-router-react/**",
                        "packages/tanstack-router-solid/**",
                        "packages/tanstack-start/**",
                        "packages/preset/**",
                        // @anchor:new-core-trigger
                    ],
                },
                tag: "v{{version}}",
                files: [
                    { path: "package.json", kind: "manifest" },
                    { path: "packages/core/package.json", kind: "manifest" },
                    { path: "packages/vite/package.json", kind: "manifest" },
                    { path: "packages/ai/package.json", kind: "manifest" },
                    {
                        path: "packages/typescript/package.json",
                        kind: "manifest",
                    },
                    {
                        path: "packages/search-orama/package.json",
                        kind: "manifest",
                    },
                    {
                        path: "packages/search-minisearch/package.json",
                        kind: "manifest",
                    },
                    {
                        path: "packages/search-transformers/package.json",
                        kind: "manifest",
                    },
                    { path: "packages/solid/package.json", kind: "manifest" },
                    {
                        path: "packages/solid-web/package.json",
                        kind: "manifest",
                    },
                    { path: "packages/react/package.json", kind: "manifest" },
                    {
                        path: "packages/react-web/package.json",
                        kind: "manifest",
                    },
                    {
                        path: "packages/solid-start/package.json",
                        kind: "manifest",
                    },
                    {
                        path: "packages/tanstack-router/package.json",
                        kind: "manifest",
                    },
                    {
                        path: "packages/tanstack-router-react/package.json",
                        kind: "manifest",
                    },
                    {
                        path: "packages/tanstack-router-solid/package.json",
                        kind: "manifest",
                    },
                    {
                        path: "packages/tanstack-start/package.json",
                        kind: "manifest",
                    },
                    {
                        path: "packages/preset/package.json",
                        kind: "manifest",
                    },
                    // @anchor:new-core-manifest
                    {
                        path: "bun.lock",
                        kind: "lockfile",
                        refresh: ["bun", "install", "--lockfile-only"],
                    },
                ],
                changelog: { path: "CHANGELOG.md", rollup: true },
            },
            // @anchor:new-independent-package
            // @anchor:new-tooling-package
        },
    },
    releasePr: {
        enabled: true,
        defaultChannel: "rc",
        sync: {
            enabled: true,
            autoOpen: false,
        },
    },
    tagging: {
        requiredChecks: [{ name: "CI Passed" }],
    },
    ci: {
        adapter: "github-actions",
        node: "26",
        cli: {
            version: "0.12.0",
            integrity: "sha256-mf/cfQ4e/ITnK2krHX5h81Q3xIj5EOA1puHfOEjmwVM=",
        },
    },
    publish: {
        enabled: true,
        verify: [["bun", "run", "build:packages"]],
        publishers: [
            ...(CORE_NPM_PACKAGES.length > 0
                ? [
                      {
                          id: "npm",
                          adapter: "npm" as const,
                          order: 1,
                          groups: ["core"],
                          options: {
                              provenance: true,
                              packages: [...CORE_NPM_PACKAGES],
                          },
                      },
                  ]
                : []),
            ...INDEPENDENT_NPM_GROUPS.map(
                (entry: { id: string; group: string; dir: string }, index) => ({
                    id: entry.id,
                    adapter: "npm" as const,
                    order: index + 2,
                    groups: [entry.group],
                    options: {
                        provenance: true,
                        packages: [{ name: entry.group, dir: entry.dir }],
                    },
                }),
            ),
            {
                id: "cloudflare-pages",
                adapter: "cloudflare-pages",
                order: 50,
                groups: ["core"],
                build: ["bun", "tooling/build-docs.ts"],
                options: {
                    projects: [
                        {
                            name: "pureform-docs",
                            dir: "apps/docs/dist/client",
                            branchMap: {
                                latest: "main",
                            },
                        },
                    ],
                    credentials: {
                        apiToken: { secret: "CLOUDFLARE_API_TOKEN" },
                        accountId: { var: "CLOUDFLARE_ACCOUNT_ID" },
                    },
                },
            },
            {
                id: "github-release",
                adapter: "github-release",
                order: 100,
                options: {
                    generateNotes: true,
                },
            },
        ],
    },
});
