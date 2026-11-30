import { FC } from "react";
import info from "./data";
import SectionHeading from "./SectionHeading";
import TechChip, { brandStyle, TechGlyph } from "./TechChip";

const Skills: FC = () => {
    const { pythonStack, skillGroups } = info;

    return (
        <section
            className="home-section mx-auto w-full max-w-6xl px-5 sm:px-8"
            id="skills"
        >
            <SectionHeading
                comment="what I work with"
                lede="Python on the back end, TypeScript from the API to the UI, and the infrastructure to ship both."
                title="Skills and stack"
            />

            <div className="skills-grid mt-12 sm:mt-14">
                <article className="skill-card skill-card--python" data-reveal>
                    <header className="flex items-start gap-4">
                        <span
                            className="python-mark"
                            style={brandStyle("Python")}
                        >
                            <TechGlyph name="Python" />
                        </span>
                        <div>
                            <h3 className="text-xl font-bold text-fg sm:text-2xl">
                                Python back end
                            </h3>
                            <p className="mt-1 max-w-md text-sm leading-relaxed text-muted">
                                My primary stack for APIs, data-heavy domains
                                and background work.
                            </p>
                        </div>
                    </header>

                    <p aria-hidden className="pkg-cmd" data-pkg-cmd>
                        pip install -r requirements.txt
                    </p>

                    <ul aria-label="Python packages I use" className="pkg-list">
                        {pythonStack.map(pkg => (
                            <li
                                className="pkg-row"
                                data-pkg
                                key={pkg.name}
                                style={brandStyle(pkg.name)}
                            >
                                <TechGlyph
                                    className="pkg-icon"
                                    name={pkg.name}
                                />
                                <code className="pkg-name">
                                    {pkg.name.toLowerCase()}
                                </code>
                                <span className="pkg-note">{pkg.note}</span>
                                <svg
                                    aria-hidden
                                    className="pkg-check"
                                    data-pkg-check
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={2.5}
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        d="m5 13 4 4L19 7"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </li>
                        ))}
                    </ul>
                </article>

                {skillGroups.map(group => (
                    <article
                        className="skill-card"
                        data-reveal
                        key={group.label}
                    >
                        <h3 className="text-base font-bold text-fg">
                            {group.label}
                        </h3>
                        <ul className="mt-4 flex flex-wrap gap-2">
                            {group.items.map(item => (
                                <li key={item}>
                                    <TechChip name={item} />
                                </li>
                            ))}
                        </ul>
                    </article>
                ))}
            </div>
        </section>
    );
};

export default Skills;
