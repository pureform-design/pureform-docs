import unitTestConfig from "@pureform-docs/vitest-config/unit";
import solid from "@solidjs/vite-plugin";
import { mergeConfig, type UserWorkspaceConfig } from "vitest/config";

export default mergeConfig(unitTestConfig, {
    plugins: [solid()],
    resolve: {
        conditions: ["development", "browser", "solid"],
    },
    test: {
        environment: "jsdom",
        testTimeout: 5000,
        include: ["./src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"],
        exclude: [
            "./src/**/__tests__/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}",
        ],
    },
} satisfies UserWorkspaceConfig);
