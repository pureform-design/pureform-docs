import { describe, expect, it } from "vitest";

import {
    EDIT_SOURCE_PROVIDERS,
    inferEditSourceProvider,
    parseGitRemoteUrl,
    resolveEditSource,
    resolveEditUrl,
    resolveSourceFileUrl,
    type EditSourceProviderPreset,
} from "./edit-source.js";

describe("edit-source", () => {
    it("resolves built-in providers (GitHub, GitLab, Bitbucket, Codeberg, Gitea, Forgejo, Azure DevOps)", () => {
        expect(
            resolveEditSource("guides/intro.mdx", {
                provider: "github",
                owner: "pureform-design",
                repo: "pureform-docs",
                branch: "main",
                dir: "apps/docs/content/docs",
            }),
        ).toEqual({
            url: "https://github.com/pureform-design/pureform-docs/edit/main/apps/docs/content/docs/guides/intro.mdx",
            label: "Edit on GitHub",
            openLabel: "Open in GitHub",
            provider: "github",
        });

        expect(
            resolveEditSource("guides/intro.mdx", {
                provider: "gitlab",
                owner: "acme",
                repo: "handbook",
                branch: "develop",
                dir: "docs",
            }),
        ).toEqual({
            url: "https://gitlab.com/acme/handbook/-/edit/develop/docs/guides/intro.mdx",
            label: "Edit on GitLab",
            openLabel: "Open in GitLab",
            provider: "gitlab",
        });

        expect(
            resolveEditSource("guides/intro.mdx", {
                provider: "bitbucket",
                owner: "acme",
                repo: "docs",
            }),
        ).toEqual({
            url: "https://bitbucket.org/acme/docs/src/main/guides/intro.mdx?mode=edit",
            label: "Edit on Bitbucket",
            openLabel: "Open in Bitbucket",
            provider: "bitbucket",
        });

        expect(
            resolveEditSource("guides/intro.mdx", {
                provider: "codeberg",
                owner: "acme",
                repo: "docs",
                dir: "content",
            }),
        ).toEqual({
            url: "https://codeberg.org/acme/docs/_edit/main/content/guides/intro.mdx",
            label: "Edit on Codeberg",
            openLabel: "Open in Codeberg",
            provider: "codeberg",
        });

        expect(
            resolveEditSource("guides/intro.mdx", {
                provider: "gitea",
                host: "git.internal.dev",
                owner: "platform",
                repo: "docs",
            }),
        ).toEqual({
            url: "https://git.internal.dev/platform/docs/_edit/main/guides/intro.mdx",
            label: "Edit on Gitea",
            openLabel: "Open in Gitea",
            provider: "gitea",
        });

        expect(
            resolveEditSource("guides/intro.mdx", {
                provider: "azure-devops",
                owner: "myorg",
                project: "web",
                repo: "docs",
                dir: "content",
            }),
        ).toEqual({
            url: "https://dev.azure.com/myorg/web/_git/docs?path=%2Fcontent%2Fguides%2Fintro.mdx&version=GBmain&_a=edit",
            label: "Edit in Azure DevOps",
            openLabel: "Open in Azure DevOps",
            provider: "azure-devops",
        });
    });

    it("supports custom EditSourceProviderPreset and label overrides", () => {
        const customProvider: EditSourceProviderPreset = {
            id: "cms",
            label: "Edit in CMS",
            openLabel: "Open in CMS",
            buildUrl: ({ filePath, branch = "live" }) =>
                `https://cms.example.com/edit/${branch}/${filePath}`,
            buildSourceFileUrl: ({ path, lines }) =>
                `https://cms.example.com/src/${path}${lines ? `#${lines}` : ""}`,
        };

        expect(
            resolveEditSource("index.mdx", {
                provider: customProvider,
                label: "Suggest an edit",
            }),
        ).toEqual({
            url: "https://cms.example.com/edit/live/index.mdx",
            label: "Suggest an edit",
            openLabel: "Open in CMS",
            provider: "cms",
        });

        expect(
            resolveSourceFileUrl("packages/core/src/ai.ts", "10-25", {
                provider: customProvider,
            }),
        ).toBe("https://cms.example.com/src/packages/core/src/ai.ts#10-25");
    });

    it("resolves source file URLs with host-specific line anchors", () => {
        expect(
            resolveSourceFileUrl("packages/core/src/source.ts", "120-165", {
                provider: "github",
                owner: "pureform-design",
                repo: "pureform-docs",
            }),
        ).toBe(
            "https://github.com/pureform-design/pureform-docs/blob/main/packages/core/src/source.ts#L120-L165",
        );

        expect(
            resolveSourceFileUrl("src/main.ts", "42", {
                provider: "gitlab",
                owner: "acme",
                repo: "app",
            }),
        ).toBe("https://gitlab.com/acme/app/-/blob/main/src/main.ts#L42");

        expect(
            resolveSourceFileUrl("src/main.ts", "10-20", {
                provider: "bitbucket",
                owner: "acme",
                repo: "app",
            }),
        ).toBe(
            "https://bitbucket.org/acme/app/src/main/src/main.ts#lines-10:20",
        );
    });

    it("infers provider metadata from string base URLs and callbacks", () => {
        expect(
            inferEditSourceProvider(
                "https://gitlab.com/acme/docs/-/edit/main/index.mdx",
            ),
        ).toBe("gitlab");
        expect(
            inferEditSourceProvider("https://cms.internal/edit"),
        ).toBeUndefined();

        expect(
            resolveEditSource(
                "index.mdx",
                "https://gitlab.com/acme/docs/-/edit/main",
            ),
        ).toEqual({
            url: "https://gitlab.com/acme/docs/-/edit/main/index.mdx",
            label: "Edit on GitLab",
            openLabel: "Open in GitLab",
            provider: "gitlab",
        });

        expect(
            resolveEditUrl("index.mdx", {
                baseUrl: "https://git.corp.local/docs/edit",
                label: "Edit in CorpGit",
            }),
        ).toBe("https://git.corp.local/docs/edit/index.mdx");

        expect(Object.keys(EDIT_SOURCE_PROVIDERS)).toContain("forgejo");
    });

    it("defaults provider to github when omitted and pins source file URLs to commit SHAs", () => {
        const sha = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";

        expect(
            resolveEditSource("index.mdx", {
                owner: "pureform-design",
                repo: "pureform-docs",
            }),
        ).toEqual({
            url: "https://github.com/pureform-design/pureform-docs/edit/main/index.mdx",
            label: "Edit on GitHub",
            openLabel: "Open in GitHub",
            provider: "github",
        });

        expect(
            resolveSourceFileUrl(
                "packages/core/src/source.ts",
                "10-25",
                { owner: "pureform-design", repo: "pureform-docs" },
                { ref: sha },
            ),
        ).toBe(
            `https://github.com/pureform-design/pureform-docs/blob/${sha}/packages/core/src/source.ts#L10-L25`,
        );

        expect(
            resolveSourceFileUrl(
                "src/index.ts",
                "5-12",
                { provider: "codeberg", owner: "acme", repo: "app" },
                { ref: sha },
            ),
        ).toBe(
            `https://codeberg.org/acme/app/src/commit/${sha}/src/index.ts#L5-L12`,
        );

        expect(
            resolveSourceFileUrl(
                "src/index.ts",
                "5-12",
                {
                    provider: "azure-devops",
                    owner: "my-org",
                    project: "my-proj",
                    repo: "my-repo",
                },
                { ref: sha },
            ),
        ).toBe(
            `https://dev.azure.com/my-org/my-proj/_git/my-repo?path=%2Fsrc%2Findex.ts&version=GC${sha}&line=5&lineEnd=12`,
        );

        expect(
            resolveSourceFileUrl(
                "packages/core/src/ai.ts",
                "42",
                "https://github.com/pureform-design/pureform-docs/edit/main/apps/docs/content/docs",
                { ref: sha },
            ),
        ).toBe(
            `https://github.com/pureform-design/pureform-docs/blob/${sha}/packages/core/src/ai.ts#L42`,
        );
    });

    it("parses SSH and HTTPS git remote URLs with github as default provider", () => {
        expect(
            parseGitRemoteUrl(
                "git@github.com:pureform-design/pureform-docs.git",
            ),
        ).toEqual({
            provider: "github",
            host: "github.com",
            owner: "pureform-design",
            repo: "pureform-docs",
        });

        expect(
            parseGitRemoteUrl("https://gitlab.com/org/sub/repo.git"),
        ).toEqual({
            provider: "gitlab",
            host: "gitlab.com",
            owner: "org/sub",
            repo: "repo",
        });

        expect(parseGitRemoteUrl("https://codeberg.org/acme/docs")).toEqual({
            provider: "codeberg",
            host: "codeberg.org",
            owner: "acme",
            repo: "docs",
        });

        expect(
            parseGitRemoteUrl(
                "https://dev.azure.com/my-org/my-proj/_git/my-repo",
            ),
        ).toEqual({
            provider: "azure-devops",
            host: "dev.azure.com",
            owner: "my-org",
            project: "my-proj",
            repo: "my-repo",
        });
    });
});
