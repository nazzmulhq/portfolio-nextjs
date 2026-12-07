import type { ReactNode } from "react";
import "./blog.css";

/**
 * Everything under /blog: the posts are in Bangla, so the blog adds a
 * Bengali web font on top of the site's own fonts. Styling uses the
 * portfolio's tokens (globals.css); blog.css only adds the blog layout and
 * the prose styles for the imported post bodies.
 */
export default function BlogLayout({ children }: { children: ReactNode }) {
    return (
        <>
            {/* React 19 hoists this into <head> and keeps it across /blog
                navigations; the rule below is about Pages Router pages. */}
            {/* eslint-disable-next-line @next/next/no-page-custom-font */}
            <link
                rel="stylesheet"
                href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400..700&display=swap"
                precedence="default"
            />
            {children}
        </>
    );
}
