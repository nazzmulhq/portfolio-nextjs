import Link from "next/link";
import { FC } from "react";
import info from "./data";
import SectionHeading from "./SectionHeading";
import TechChip from "./TechChip";

const ExternalIcon = () => (
    <svg
        aria-hidden
        className="h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        viewBox="0 0 24 24"
    >
        <path
            d="M14 4h6v6M20 4 10 14M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

const ArrowIcon = () => (
    <svg
        aria-hidden
        className="project-arrow h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        viewBox="0 0 24 24"
    >
        <path
            d="M5 12h14m0 0-6-6m6 6-6 6"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

const Works: FC = () => {
    const { works } = info;
    // In the two-column layout the featured card takes a full row; if the rest
    // leave an orphan, the last card widens to fill its row instead.
    const orphanAtTwoCols = (works.length - 1) % 2 === 1;

    return (
        <section
            className="home-section mx-auto w-full max-w-6xl px-5 sm:px-8"
            id="works"
        >
            <SectionHeading
                comment="things I've built"
                lede="Products I've shipped at work, and developer tools I maintain in the open."
                title="Selected work"
            />

            <div className="work-grid mt-8 sm:mt-10">
                {works.map((work, i) => {
                    const external = !work.link.startsWith("/");
                    const featured = i === 0;
                    const classes = [
                        "project",
                        featured && "project--featured",
                        !featured &&
                            orphanAtTwoCols &&
                            i === works.length - 1 &&
                            "project--wide-sm",
                    ]
                        .filter(Boolean)
                        .join(" ");

                    return (
                        <article
                            className={classes}
                            data-reveal
                            key={work.title}
                        >
                            <div className="project-media">
                                <img
                                    alt=""
                                    decoding="async"
                                    loading="lazy"
                                    src={work.imageOrVideo}
                                />
                            </div>

                            <div className="project-body">
                                <p className="project-kind">
                                    {external
                                        ? "Live product"
                                        : "Open-source tool"}
                                </p>
                                <h3 className="project-title">
                                    <Link
                                        href={work.link}
                                        rel={
                                            external
                                                ? "noopener noreferrer"
                                                : undefined
                                        }
                                        target={external ? "_blank" : undefined}
                                    >
                                        {work.title}
                                    </Link>
                                </h3>

                                <div
                                    className={
                                        featured ? "space-y-2" : "space-y-1.5"
                                    }
                                >
                                    {(featured
                                        ? work.description
                                        : work.description.slice(0, 1)
                                    ).map(line => (
                                        <p
                                            className={`text-sm leading-relaxed text-muted${featured ? "" : " project-desc"}`}
                                            key={line}
                                        >
                                            {line}
                                        </p>
                                    ))}
                                </div>

                                <ul
                                    aria-label="Built with"
                                    className="flex flex-wrap gap-1.5"
                                >
                                    {(featured
                                        ? work.technologies
                                        : work.technologies.slice(0, 4)
                                    ).map(tech => (
                                        <li key={tech}>
                                            <TechChip name={tech} size="sm" />
                                        </li>
                                    ))}
                                </ul>

                                <p aria-hidden className="project-link">
                                    {external
                                        ? "Visit the site"
                                        : "Read the case study"}
                                    {external ? (
                                        <ExternalIcon />
                                    ) : (
                                        <ArrowIcon />
                                    )}
                                </p>
                            </div>
                        </article>
                    );
                })}
            </div>
        </section>
    );
};

export default Works;
