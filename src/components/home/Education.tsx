import { FC } from "react";
import info from "./data";
import SectionHeading from "./SectionHeading";

const Education: FC = () => {
    const { education } = info;

    return (
        <section
            className="home-section mx-auto w-full max-w-6xl px-5 sm:px-8"
            id="education"
        >
            <SectionHeading
                comment="where I studied"
                lede="A computer science degree on top of a four-year diploma in computer engineering."
                title="Education"
            />

            <ol className="edu-list mt-12 sm:mt-14">
                {education.map(item => (
                    <li className="edu-item" data-reveal key={item.title}>
                        <p className="edu-years">
                            {item.date.replace(/\s*-\s*/, " – ")}
                        </p>
                        <h3 className="edu-degree">{item.degree}</h3>
                        <p className="edu-school">{item.title}</p>
                    </li>
                ))}
            </ol>
        </section>
    );
};

export default Education;
