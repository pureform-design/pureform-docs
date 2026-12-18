import { pureformDocs } from "@pureform-docs/vite";
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [
        pureformDocs({
            dir: "content/docs",
            baseUrl: "/docs",
            framework: "solid",
        }),
        solid({ extensions: [".mdx", ".md"] }),
    ],
    resolve: {
        conditions: ["solid", "browser", "import", "module", "default"],
    },
});
