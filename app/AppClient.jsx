"use client";

import dynamic from "next/dynamic";

const App = dynamic(
    () => import("../frontend-src/App").then((module) => module.default),
    { ssr: false }
);

export default function AppClient() {
    return <App />;
}
