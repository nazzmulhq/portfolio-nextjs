import {
    PRIVACY_PAGE,
    REFUND_DAYS,
    REFUND_PAGE,
    SELLER,
    TERMS_PAGE,
    TERMS_VERSION,
} from "../../lib/qdb/legal";
import { USAGE_RETENTION_DAYS } from "../../lib/qdb/usage";
import type { DocPage } from "./types";

/**
 * QuickDB's Terms of Service, Privacy Policy and Refund Policy, served at
 * /quickdb/legal/<page> by (docs)/legal/[doc]/page.tsx. They sit outside the
 * guide's sidebar and reading order (nav.ts) and are linked from the footer.
 *
 * What the Privacy Policy says QuickDB collects mirrors the account server's
 * tables (src/lib/qdb/migrations) and what the extension sends (device name,
 * OS, version, plan check-ins). Change it when either changes.
 */

export interface LegalPage extends DocPage {
    /** Label in footers and link rows. */
    short: string;
    /** Shown next to "Last updated", e.g. the accepted terms version. */
    version?: string;
}

const EMAIL = `[${SELLER.email}](mailto:${SELLER.email})`;
const PLANS = "[plans page](/quickdb/billing)";

const TERMS: LegalPage = {
    slug: "legal/terms",
    short: "Terms",
    title: "Terms of Service",
    version: TERMS_VERSION.replace(/^v/, ""),
    lead: "The agreement between you and QuickDB's maker when you use the QuickDB extension, desktop app, MCP server or QuickDB account.",
    blocks: [
        { t: "h2", text: "Who we are" },
        {
            t: "p",
            text: `QuickDB is made and sold by **${SELLER.name}**, a sole proprietor based in ${SELLER.place}, trading as ${SELLER.brand} ("we", "us"). These terms are an agreement between you and ${SELLER.name}. You can reach us at ${EMAIL}.`,
        },

        { t: "h2", text: "Accepting these terms" },
        {
            t: "p",
            text: `By creating a QuickDB account, buying a plan or using QuickDB, you agree to these terms, our [Privacy Policy](${PRIVACY_PAGE}) and our [Refund Policy](${REFUND_PAGE}). If you use QuickDB for an organization, you confirm that you may accept these terms for it. If you keep using QuickDB after these terms change, you accept the new version.`,
        },

        { t: "h2", text: "What QuickDB is" },
        {
            t: "p",
            text: "QuickDB is a database tool: an extension for Visual Studio Code and compatible editors, a desktop app, and an MCP server that lets AI agents work with your databases. It runs on your own computer and connects to the databases you choose, with the credentials you give it. Using it needs a QuickDB account, and your plan decides which tools and actions are open to you.",
        },

        { t: "h2", text: "Your account" },
        {
            t: "list",
            items: [
                "You must be at least 16 years old to create an account.",
                "Give accurate details and keep them up to date.",
                "Keep your sign-in (Google, GitHub or email) secure. You are responsible for what happens under your account.",
                "An account is for one person. Don't share it. A plan may limit how many devices can be signed in at once.",
                `Tell us at ${EMAIL} straight away if you think someone else is using your account.`,
            ],
        },

        { t: "h2", text: "Plans, payment and cancellation" },
        {
            t: "list",
            items: [
                `**Free plan.** We may offer a free plan. What it includes can change.`,
                `**Paid plans.** Prices are shown on the ${PLANS} in US dollars. Sales tax or VAT is added at checkout where the law requires it.`,
                "**Reseller.** Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our orders. Paddle handles payment, invoices, taxes and billing questions, and its [buyer terms](https://www.paddle.com/legal/buyer-terms) also apply to your purchase.",
                "**Renewal.** A paid plan renews automatically at the end of each billing period (monthly or yearly, as shown when you buy) until you cancel.",
                "**Cancelling.** Cancel any time from **Plan & billing** in your account. You keep the paid plan until the end of the period you paid for, then move to the free plan. You are not charged again.",
                `**Refunds.** You can get a full refund within ${REFUND_DAYS} days of any payment. See the [Refund Policy](${REFUND_PAGE}).`,
                "**Price changes.** We tell you at least 30 days before a new price applies to your plan. It starts at your next renewal, so you can cancel before then.",
                "**Failed payments.** If a renewal can't be charged, your account may move to the free plan until the payment goes through.",
                "**Free trials.** When we offer a trial, it lasts the number of days shown when you start it, needs no card, and ends by itself, returning you to the free plan.",
            ],
        },

        { t: "h2", text: "Your data and your databases" },
        {
            t: "list",
            items: [
                `Your databases, connection details, queries and results stay on your computer. We don't receive them. See the [Privacy Policy](${PRIVACY_PAGE}).`,
                "You keep all rights to your data. We claim none.",
                "QuickDB does what you, or an AI agent you connect, tell it to do, and that can include changing or deleting data. You are responsible for those actions, for having permission to use the databases you connect to, and for keeping backups.",
            ],
        },

        { t: "h2", text: "AI features" },
        {
            t: "list",
            items: [
                "QuickDB's AI features send your request from your computer to the AI provider you choose (such as GitHub Copilot, OpenAI, Anthropic or Google), using your own account or API key with that provider. That provider's terms and privacy policy apply.",
                "AI output can be wrong. Check generated SQL, charts and answers before you rely on them or run them against real data.",
                "Don't use AI features to create content that is illegal, harmful or infringes anyone's rights.",
                "MCP tools let an AI agent act on your databases. By default QuickDB blocks or asks before write actions, but you are responsible for the agents you connect and the actions you allow.",
            ],
        },

        { t: "h2", text: "Acceptable use" },
        { t: "p", text: "Don't use QuickDB or our website to:" },
        {
            t: "list",
            items: [
                "break the law, or access databases or systems you aren't allowed to access;",
                "commit fraud, send spam or harm other people;",
                "infringe anyone's intellectual property or privacy;",
                "interfere with our service: upload malware, probe or test the security of our servers, overload them or scrape them;",
                "get around sign-in or plan limits, for example by changing, decompiling or patching QuickDB's licence checks, or by sharing accounts;",
                "resell or sublicense QuickDB without our written permission.",
            ],
        },

        { t: "h2", text: "Intellectual property" },
        {
            t: "p",
            text: `QuickDB, its code, design, name and logo, and this website belong to ${SELLER.name}. While your account is in good standing, we give you a personal, non-exclusive, non-transferable licence to use QuickDB as your plan allows. QuickDB includes open-source components, which stay under their own licences. If you send us feedback or ideas, we may use them without owing you anything.`,
        },

        { t: "h2", text: "Availability and changes" },
        {
            t: "p",
            text: "We work to keep QuickDB and the account service running, but we don't promise they will always be available or free of errors. QuickDB checks your plan with our server while it runs; if it can't reach the server for more than a few minutes, its tools lock until it can. We may change, add or remove features. If we remove a major feature of a paid plan during a period you have paid for, you can ask for a refund of the unused part.",
        },

        { t: "h2", text: "Suspension and ending" },
        {
            t: "p",
            text: "You can stop using QuickDB at any time and ask us to delete your account. We may suspend or close an account that seriously or repeatedly breaks these terms, doesn't pay, or puts the service or other people at risk, for example through fraud or a security threat. Where we reasonably can, we warn you first and tell you why. If we close your account when you haven't broken these terms, we refund the unused part of any paid period.",
        },

        { t: "h2", text: "Disclaimer and liability" },
        {
            t: "p",
            text: `QuickDB is provided "as is". As far as the law allows, we give no warranties beyond those in these terms, and we are not liable for indirect or consequential losses, lost profits, or lost or damaged data. Our total liability for any claim is limited to what you paid us in the 12 months before the claim. Nothing in these terms limits rights you have as a consumer that the law says can't be limited, or liability for fraud, or for death or personal injury caused by negligence.`,
        },

        { t: "h2", text: "Governing law" },
        {
            t: "p",
            text: "These terms are governed by the laws of Bangladesh, and the courts of Dhaka can hear disputes about them. If you are a consumer, you also keep the protection of the mandatory laws of the country where you live, and you can bring a claim there.",
        },

        { t: "h2", text: "Changes to these terms" },
        {
            t: "p",
            text: "We may update these terms. The date at the top shows the current version. For important changes we tell you by email or in your account at least 14 days before they apply.",
        },

        { t: "h2", text: "Contact" },
        { t: "p", text: `Questions about these terms: ${EMAIL}.` },
    ],
};

const PRIVACY: LegalPage = {
    slug: "legal/privacy",
    short: "Privacy",
    title: "Privacy Policy",
    lead: "What personal data QuickDB collects, why, who sees it and what you can do about it. In short: your databases and queries never leave your computer.",
    blocks: [
        { t: "h2", text: "Who we are" },
        {
            t: "p",
            text: `QuickDB is run by **${SELLER.name}**, a sole proprietor based in ${SELLER.place}, trading as ${SELLER.brand} ("we", "us"). We are the controller of the personal data described here. Privacy questions and requests: ${EMAIL}.`,
        },

        { t: "h2", text: "What stays on your computer" },
        {
            t: "p",
            text: "QuickDB runs on your own computer. These never reach our servers:",
        },
        {
            t: "list",
            items: [
                "your database connections, hosts, user names and passwords;",
                "your queries and results, table data, query history, saved queries, dashboards and diagrams;",
                "your AI provider settings and API keys.",
            ],
        },
        {
            t: "p",
            text: "To open tables quickly, QuickDB keeps the first rows of the tables you browse in a temporary cache file in VS Code's storage folder for QuickDB, readable only by your user account and never larger than about 18 MB. It is emptied when you disconnect from that database and deleted when QuickDB closes.",
        },
        {
            t: "p",
            text: "When you use an AI feature, QuickDB sends the request straight from your computer to the AI provider you picked (such as GitHub Copilot through VS Code, OpenAI, Anthropic or Google). The request can include your question and the parts of your schema or data the feature needs. We don't see it, and that provider's privacy policy applies.",
        },

        { t: "h2", text: "What we collect" },
        {
            t: "table",
            head: ["Data", "What it is"],
            rows: [
                [
                    "Account",
                    "Your email address and name; the job title, organization, team size and main use you give during setup; and the profile photo you upload or that Google or GitHub provides.",
                ],
                [
                    "Sign-in",
                    "Your Google or GitHub account ID and email if you sign in with them, and the tokens they return (stored encrypted). For email sign-in links: the address, and when and from which IP address the link was requested.",
                ],
                ["Terms", "When you accepted the terms, and which version."],
                [
                    "Plan and billing",
                    "Your plan, its status and dates, and payment records: amount, currency, status, date and the payment provider's reference numbers. Card details go to the payment provider and never reach us.",
                ],
                [
                    "Devices",
                    "For each computer where you sign in to QuickDB: its name, operating system, QuickDB version, a hashed device identifier, and when it last checked in, from which IP address and the approximate place (city, region and country) that address belongs to. While QuickDB runs, it checks your plan with our server every few minutes, so this shows where the device was last used. When you uninstall the VS Code extension, VS Code lets QuickDB tell our server once, with that device's identifier, a code our server gave that device and the QuickDB version; we record when it was uninstalled and sign that device out. To do that, QuickDB keeps the code and our server's address in a small file in its own install folder, which is removed with it.",
                ],
                [
                    "Security logs",
                    "Sign-in attempts (time, method, result, IP address, browser, and the approximate country, region and city of that IP address), your signed-in browser sessions (IP address, browser, last activity), security events such as blocked requests, and a record of changes made to your account by you or an administrator, such as a plan change.",
                ],
                [
                    "Feature usage",
                    "While you are signed in, the QuickDB extension and desktop app report which QuickDB tools you open and how long each stays in front, which plan actions (such as adding rows or exporting) and QuickDB commands you run, and when, with the app, its version, your operating system and the approximate country, region and city of your IP address. Only names of QuickDB's own tools, actions and commands are sent: never your queries, results, table or connection names, or any data from your databases.",
                ],
                [
                    "Website use",
                    "Our website (the portfolio and the QuickDB guide) uses Google Analytics, which records the pages you visit, your approximate location, device and browser through cookies.",
                ],
            ],
        },
        {
            t: "p",
            text: "Places come from location details our hosting provider adds to each request, or else from an offline IP location database on our own server ([IP Geolocation by DB-IP](https://db-ip.com)). Your IP address is not sent to any location service. They are approximate, to the city at best, and can be wrong, for example behind a VPN. We never use your device's GPS or precise location.",
        },
        {
            t: "p",
            text: "You can stop feature usage reports: in VS Code, turn off telemetry (the `telemetry.telemetryLevel` setting); in the desktop app, switch off **Send feature usage** in its settings. QuickDB administrators can also switch them off for everyone.",
        },

        { t: "h2", text: "Why we use it" },
        {
            t: "table",
            head: ["Purpose", "Data", "Legal basis"],
            rows: [
                [
                    "Run your account, sign you in and apply your plan in QuickDB",
                    "Account, sign-in, terms, devices, plan",
                    "Contract",
                ],
                [
                    "Take payments and keep accounting records",
                    "Plan and billing",
                    "Contract; legal obligation",
                ],
                [
                    "Keep accounts and the service secure; stop fraud and abuse",
                    "Sign-in, devices, security logs",
                    "Legitimate interests",
                ],
                [
                    "Send sign-in links and important account or billing notices",
                    "Email address",
                    "Contract",
                ],
                [
                    "Understand who uses QuickDB (for example, how many people finish setup) and plan the product",
                    "Account details from setup",
                    "Legitimate interests",
                ],
                [
                    "See which tools and actions are used, and for how long, to improve QuickDB and its plans",
                    "Feature usage",
                    "Legitimate interests",
                ],
                [
                    "Count website visits and improve the site",
                    "Website use",
                    "Legitimate interests, or consent where the law requires it",
                ],
            ],
        },
        {
            t: "p",
            text: "We don't sell your personal data, use it for advertising, or send you marketing email.",
        },

        { t: "h2", text: "Who we share it with" },
        {
            t: "list",
            items: [
                "**Paddle** (Paddle.com), our reseller and Merchant of Record, which processes orders, payments, invoices and taxes. Paddle receives your email and billing details and handles them under its own [privacy notice](https://www.paddle.com/legal/privacy).",
                "**Hostinger**, which hosts our website, account service and database.",
                "**Our email delivery provider**, which sends sign-in links.",
                "**Google and GitHub**, if you choose to sign in with them.",
                "**Google Analytics**, for website statistics.",
                "Professional advisers, such as accountants or lawyers, and public authorities when the law requires it.",
            ],
        },
        {
            t: "p",
            text: "QuickDB administrators can see account details, plan and payment records, devices, security logs, the approximate place of each sign-in and of each device's latest check-in, and feature usage, to run, protect and improve the service. If QuickDB is ever sold or transferred, your data would move with it under this policy, and we would tell you first.",
        },

        { t: "h2", text: "Where it is stored" },
        {
            t: "p",
            text: "Our service providers may store and process data outside your country, including outside Bangladesh. We only use providers that commit to protecting it.",
        },

        { t: "h2", text: "How long we keep it" },
        {
            t: "list",
            items: [
                "Account, device and plan data: while your account exists.",
                "Sign-in history, sessions and security logs: while your account exists, and no longer than we need them to protect the service.",
                `Feature usage: ${USAGE_RETENTION_DAYS} days, then it is deleted.`,
                "Payment records: as long as tax and accounting law requires.",
                "When you ask us to delete your account, we delete or anonymize everything else within 30 days.",
            ],
        },

        { t: "h2", text: "Your rights" },
        {
            t: "p",
            text: "Depending on where you live, you can ask us to:",
        },
        {
            t: "list",
            items: [
                "give you a copy of your personal data;",
                "correct it (you can also change your name, job title and photo on the Profile page of your account);",
                "delete it, along with your account;",
                "restrict or stop a use you object to;",
                "withdraw consent you gave, without affecting what happened before.",
            ],
        },
        {
            t: "p",
            text: `Email ${EMAIL} from the address on your account. We reply within 30 days and may need to confirm it's you. You can also complain to the data protection authority where you live.`,
        },

        { t: "h2", text: "Cookies" },
        {
            t: "table",
            head: ["Cookie", "Purpose"],
            rows: [
                ["`qdb_web_session`", "Keeps you signed in to your QuickDB account."],
                ["`qdb_csrf`", "Protects the forms in your account from forged requests."],
                [
                    "`qdb_oauth_state`, `qdb_ext_auth_tx`",
                    "Link the steps of a sign-in, including signing in from VS Code or the desktop app. Short-lived.",
                ],
                [
                    "`qdb_plan_pick`",
                    "Remembers the plan you chose on the plans page while you sign in. Lasts 30 minutes.",
                ],
                ["`_ga`, `_ga_*`", "Google Analytics: counts visits to our website."],
                [
                    "Paddle checkout",
                    "On the checkout page, Paddle's payment window sets its own cookies to take the payment and prevent fraud, under Paddle's privacy notice.",
                ],
            ],
        },
        {
            t: "p",
            text: "The QuickDB cookies are needed for sign-in and your account to work. The site also saves your light or dark theme in your browser's local storage. You can block or delete cookies in your browser, but you can't sign in without the QuickDB ones.",
        },

        { t: "h2", text: "Security" },
        {
            t: "p",
            text: "We use encrypted connections (HTTPS), store session and sign-in tokens only as hashes, encrypt the tokens Google and GitHub return, and limit access to account data to QuickDB administrators. No system is perfectly secure; if a breach affects your data, we will tell you as the law requires.",
        },

        { t: "h2", text: "Children" },
        {
            t: "p",
            text: `QuickDB is a tool for developers and isn't meant for anyone under 16. We don't knowingly collect children's data. If you think we have, contact ${EMAIL} and we will delete it.`,
        },

        { t: "h2", text: "Changes to this policy" },
        {
            t: "p",
            text: "We post changes here and update the date at the top. For important changes we also tell you by email or in your account.",
        },
    ],
};

const REFUNDS: LegalPage = {
    slug: "legal/refunds",
    short: "Refunds",
    title: "Refund Policy",
    lead: `If you aren't happy with a paid QuickDB plan, you can get a full refund within ${REFUND_DAYS} days of the payment.`,
    blocks: [
        { t: "h2", text: `${REFUND_DAYS}-day refund` },
        {
            t: "p",
            text: `You can ask for a full refund of any QuickDB payment, including a renewal, within **${REFUND_DAYS} days** of the date you were charged. You don't need to give a reason.`,
        },

        { t: "h2", text: "How to ask for a refund" },
        {
            t: "list",
            items: [
                "Go to [paddle.net](https://paddle.net), look up your order with the email address you paid with, and request a refund; or",
                `email ${EMAIL} from the address on your QuickDB account.`,
            ],
        },
        {
            t: "p",
            text: "Paddle, our reseller, sends the refund to the payment method you used. How soon it shows up depends on your bank, usually within a few business days.",
        },

        { t: "h2", text: "What happens to your plan" },
        {
            t: "p",
            text: "After a refund, your account moves to the free plan. Your connections and data stay on your computer, untouched.",
        },

        { t: "h2", text: "Cancelling instead" },
        {
            t: "p",
            text: "To stop future payments without a refund, cancel from **Plan & billing** in your account. You keep your plan until the end of the period you paid for and aren't charged again.",
        },

        { t: "h2", text: "Free plans and trials" },
        {
            t: "p",
            text: "Free plans and free trials cost nothing, so there is nothing to refund. A trial needs no card and ends by itself.",
        },

        { t: "h2", text: "Your legal rights" },
        {
            t: "p",
            text: `This policy adds to the rights you have under consumer law where you live; it doesn't replace them. See also our [Terms of Service](${TERMS_PAGE}).`,
        },

        { t: "h2", text: "Contact" },
        { t: "p", text: `Questions about a payment or refund: ${EMAIL}.` },
    ],
};

/** In footer order. */
export const LEGAL_PAGES: LegalPage[] = [TERMS, PRIVACY, REFUNDS];

export function findLegalPage(doc: string): LegalPage | undefined {
    return LEGAL_PAGES.find(p => p.slug === `legal/${doc}`);
}
