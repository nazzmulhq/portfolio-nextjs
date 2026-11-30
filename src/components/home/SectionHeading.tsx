import { FC, ReactNode } from "react";

export interface ISectionHeading {
    /** Written as a code comment above the title, e.g. "where I've worked". */
    comment: string;
    title: string;
    lede?: ReactNode;
}

const SectionHeading: FC<ISectionHeading> = ({ comment, title, lede }) => (
    <header className="max-w-3xl" data-heading>
        <p className="code-comment" data-heading-label>
            <span aria-hidden className="text-faint">
                #{" "}
            </span>
            {comment}
        </p>

        <h2 className="display section-title mt-3 text-fg" data-heading-title>
            {title}
        </h2>

        {lede && (
            <p
                className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg"
                data-heading-lede
            >
                {lede}
            </p>
        )}
    </header>
);

export default SectionHeading;
