import { FC } from "react";
import CodeWindow from "./CodeWindow";
import info from "./data";
import HeroActions from "./HeroActions";

const Home: FC = () => {
    const { me, hero } = info;

    return (
        <section className="hero" id="home">
            <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:gap-14">
                <div className="min-w-0">
                    <div className="flex items-center gap-3.5" data-hero>
                        <span className="hero-avatar">
                            <span className="hero-avatar-img">
                                <img
                                    alt={me.name}
                                    height={1412}
                                    src={me.image}
                                    width={1114}
                                />
                            </span>
                        </span>
                        <div className="min-w-0 leading-tight">
                            <p className="text-sm font-semibold text-fg">
                                Open to new opportunities
                            </p>
                            <p className="mt-1 text-[0.8rem] text-muted">
                                {hero.position}
                            </p>
                        </div>
                    </div>

                    <h1 className="display hero-name mt-8 text-fg">
                        <span className="line-mask">
                            <span className="block" data-hero-line>
                                Nazmul
                            </span>
                        </span>
                        <span className="line-mask">
                            <span className="block" data-hero-line>
                                Haque
                            </span>
                        </span>
                    </h1>

                    <p
                        className="mt-6 max-w-xl text-xl font-semibold leading-snug text-fg sm:text-2xl"
                        data-hero
                    >
                        {hero.role}
                    </p>
                    <p
                        className="mt-3 max-w-136 text-[0.95rem] leading-relaxed text-muted sm:text-base"
                        data-hero
                    >
                        {hero.intro}
                    </p>

                    <div data-hero>
                        <HeroActions email={me.email} />
                    </div>

                    <dl className="hero-facts" data-hero>
                        {hero.facts.map(fact => (
                            <div className="hero-fact" key={fact.label}>
                                <dt>{fact.label}</dt>
                                <dd>
                                    <span data-count={fact.count}>
                                        {fact.count}
                                    </span>
                                    {fact.suffix}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </div>

                <div className="min-w-0" data-hero-window>
                    <CodeWindow />
                </div>
            </div>
        </section>
    );
};

export default Home;
