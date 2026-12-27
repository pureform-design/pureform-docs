import { PureformProvider } from "@pureform/solid-web";
import { RouterProvider } from "@tanstack/solid-router";

import { registry } from "../.pureform";
import { createAppRouter } from "./router";

import "./App.css";

export interface AppProps {
    router?: ReturnType<typeof createAppRouter>;
}

// Created outside `hydrate()` on the client so router initialization does not
// consume hydration IDs (on the server, `setup.tsx` creates per-request instances).
const clientRouter =
    typeof window !== "undefined" ? createAppRouter() : undefined;

export default function App(props: AppProps) {
    const router = props.router ?? clientRouter;
    if (!router) {
        throw new Error("App requires a router instance on the server.");
    }
    return (
        <PureformProvider registry={registry}>
            <RouterProvider router={router} />
        </PureformProvider>
    );
}
