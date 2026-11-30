"use client";

import dynamic from "next/dynamic";
import "swagger-ui-react/swagger-ui.css";

const SwaggerUI = dynamic(() => import("swagger-ui-react"), {
    ssr: false,
    loading: () => <p>Loading API documentation...</p>,
});

export default function QuickDbApiDocs() {
    const specUrl = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/api/quickdb/openapi`;
    return <SwaggerUI url={specUrl} supportedSubmitMethods={[]} />;
}
