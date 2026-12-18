import unitTestConfig from "@pureform-docs/vitest-config/unit";
import react from "@vitejs/plugin-react";
import { mergeConfig, type UserWorkspaceConfig } from "vitest/config";

export default mergeConfig(unitTestConfig, {
    plugins: [react()],
    test: {
        environment: "jsdom",
        testTimeout: 5000,
        include: ["./src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"],
        exclude: [
            "./src/**/__tests__/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}",
        ],
    },
} satisfies UserWorkspaceConfig);
