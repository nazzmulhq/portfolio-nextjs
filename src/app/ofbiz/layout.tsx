import type { ReactNode } from "react";
import OfbizDrawer from "@src/components/ofbiz/OfbizDrawer";
import OfbizHeader from "@src/components/ofbiz/OfbizHeader";
import { getCompactSearchIndex, getOfbizMeta } from "@src/lib/ofbiz/content";
import "./ofbiz.css";

export default function OfbizLayout({ children }: { children: ReactNode }) {
    const meta = getOfbizMeta();
    const searchEntries = getCompactSearchIndex();

    return (
        <>
            {/* eslint-disable-next-line @next/next/no-page-custom-font */}
            <link
                rel="stylesheet"
                href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400..700&display=swap"
                precedence="default"
            />
            <div className="ofb" lang="bn">
                <div aria-hidden="true" className="ofb-backdrop" />
                <OfbizHeader searchEntries={searchEntries} />
                <OfbizDrawer domains={meta.domains} />
                {children}
            </div>
        </>
    );
}
