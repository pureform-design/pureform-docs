import unitTestConfig from "@pureform-docs/vitest-config/unit";
import solid from "@solidjs/vite-plugin";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
    unitTestConfig,
    defineConfig({
        plugins: [solid()],
        resolve: {
            conditions: ["solid", "browser", "import", "module", "default"],
        },
        test: {
            environment: "jsdom",
            testTimeout: 5000,
            include: ["./src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"],
            exclude: [
                "./src/**/__tests__/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}",
            ],
            server: {
                deps: {
                    inline: [/@pureform\/solid/, /@pureform-mdx\/solid/],
                },
            },
        },
    }),
);
