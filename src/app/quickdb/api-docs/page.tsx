import type { Metadata } from "next";
import QuickDbApiDocs from "@components/qdb/QuickDbApiDocs";

export const metadata: Metadata = {
    title: "API Documentation",
    description: "QuickDB GitHub OAuth API documentation.",
};

export default function QuickDbApiDocsPage() {
    const openApiUrl = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/api/quickdb/openapi`;

    return (
        <main className="mx-auto min-h-screen max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <header className="mb-6">
                <h1 className="text-3xl font-semibold text-fg">QuickDB API Documentation</h1>
                <p className="mt-2 text-muted">
                    GitHub OAuth start and callback endpoints. OpenAPI JSON:{" "}
                    <a className="text-accent underline" href={openApiUrl}>
                        /api/quickdb/openapi
                    </a>
                    .
                </p>
            </header>
            <QuickDbApiDocs />
        </main>
    );
}
