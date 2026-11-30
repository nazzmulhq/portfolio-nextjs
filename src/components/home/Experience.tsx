import { FC } from "react";
import info from "./data";
import SectionHeading from "./SectionHeading";
import TechChip from "./TechChip";

interface Role {
    title: string;
    company: string;
    date: string;
    address?: string;
    description: string[];
    problemSolved?: string;
    technologies?: string[];
}

/** "Jul 2021 - Nov 2021 (Internship)" → start, end, and the parenthetical note. */
const splitDate = (date: string) => {
    const [start, rawEnd = ""] = date.split(/\s+-\s+/);
    const note = rawEnd.match(/\(([^)]+)\)\s*$/)?.[1];
    const end = rawEnd.replace(/\s*\([^)]*\)\s*$/, "");
    return { start, end, note };
};

/** "Borak Zahir Tower, Kawran Bazar, Dhaka 1205" → "Dhaka". */
const cityOf = (address?: string) => address?.match(/(Dhaka)/i)?.[1];

const Experience: FC = () => {
    const roles = info.experience as Role[];
    const companies = new Set(roles.map(r => r.company)).size;
    const firstYear = roles[roles.length - 1]?.date.match(/\d{4}/)?.[0];

    return (
        <section
            className="home-section mx-auto w-full max-w-6xl px-5 sm:px-8"
            id="experience"
        >
            <SectionHeading
                comment="where I've worked"
                lede={`${roles.length} roles at ${companies} companies since ${firstYear}: ERP platforms, multi-tenant SaaS and Python services for agriculture and insurance.`}
                title="Experience"
            />

            <div className="timeline mt-12 sm:mt-16" data-timeline>
                <span aria-hidden className="timeline-rail">
                    <span className="timeline-fill" data-timeline-fill />
                </span>

                <ol className="timeline-list">
                    {roles.map(role => {
                        const { start, end, note } = splitDate(role.date);
                        const current = /present/i.test(end);
                        const city = cityOf(role.address);

                        return (
                            <li
                                className={`timeline-item${current ? " is-current" : ""}`}
                                data-timeline-item
                                key={role.title + role.date}
                            >
                                <span aria-hidden className="timeline-node" />

                                <p className="timeline-when">
                                    <time>{start}</time>
                                    <span aria-hidden className="text-faint">
                                        {" – "}
                                    </span>
                                    <time
                                        className={
                                            current ? "text-hot" : undefined
                                        }
                                    >
                                        {end}
                                    </time>
                                    {note && (
                                        <span className="timeline-note">
                                            {note}
                                        </span>
                                    )}
                                </p>

                                <article className="timeline-body" data-reveal>
                                    <p className="text-sm font-semibold text-accent">
                                        {role.company}
                                        {city && (
                                            <span className="font-normal text-muted">
                                                , {city}
                                            </span>
                                        )}
                                    </p>
                                    <h3 className="mt-1 text-xl font-bold tracking-tight text-fg sm:text-2xl">
                                        {role.title}
                                    </h3>

                                    {role.problemSolved && (
                                        <p className="timeline-impact">
                                            {role.problemSolved}
                                        </p>
                                    )}

                                    <ul className="mt-4 space-y-2">
                                        {role.description.map(line => (
                                            <li
                                                className="timeline-point"
                                                key={line}
                                            >
                                                {line}
                                            </li>
                                        ))}
                                    </ul>

                                    {role.technologies && (
                                        <ul
                                            aria-label="Technologies"
                                            className="mt-5 flex flex-wrap gap-1.5"
                                        >
                                            {role.technologies.map(tech => (
                                                <li key={tech}>
                                                    <TechChip
                                                        name={tech}
                                                        size="sm"
                                                    />
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </article>
                            </li>
                        );
                    })}
                </ol>
            </div>
        </section>
    );
};

export default Experience;
