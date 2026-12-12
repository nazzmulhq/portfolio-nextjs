export interface OfbizEnginePillar {
    id: string;
    step: string;
    name: string;
    ofbizTech: string;
    fastapiEquivalent: string;
    summaryBn: string;
    keyFiles: string[];
}

export interface OfbizOfficialModule {
    code: string;
    name: string;
    nameBn: string;
    capabilitiesBn: string;
    domainKeys: string[];
}

export interface OfbizOfficialResource {
    label: string;
    url: string;
    noteBn: string;
}

export interface OfbizWebAppMount {
    mount: string;
    title: string;
    domainKey: string;
    roleBn: string;
}

export const OFBIZ_ENGINE_PILLARS: OfbizEnginePillar[] = [
    {
        id: "mvc",
        step: "01",
        name: "Web MVC Controller & Routing",
        ofbizTech: "ControlServlet + controller.xml (request-map & view-map)",
        fastapiEquivalent: "FastAPI APIRouter + Depends() + OpenAPI validation",
        summaryBn:
            "ক্লায়েন্টের প্রতিটি HTTP/REST রিকোয়েস্ট `controller.xml`-এর ম্যাপিং দিয়ে ইভেন্ট, সার্ভিস অথবা ভিউ রেন্ডারিংয়ে রাউট হয়। UI ও বিজনেস লজিক সম্পূর্ণ আলাদা থাকে।",
        keyFiles: ["controller.xml", "web.xml", "REST / SOAP / XML-RPC"],
    },
    {
        id: "service",
        step: "02",
        name: "Service Engine & ECA Rules",
        ofbizTech: "servicedef.xml (Java / Groovy / Mini-lang) + SECA / EECA",
        fastapiEquivalent: "Service Layer + Async Tasks + SQLAlchemy Event Hooks",
        summaryBn:
            "সিনক্রোনাস ও অ্যাসিনক্রোনাস (Job Scheduler) সার্ভিস এক্সিকিউশন, ট্রানজেকশন বাউন্ডারি, পারমিশন চেক এবং ECA (Event-Condition-Action) দিয়ে স্বয়ংক্রিয় ক্যাসকেডিং প্রসেস চালায়।",
        keyFiles: ["servicedef.xml", "secas.xml", "eecas.xml"],
    },
    {
        id: "entity",
        step: "03",
        name: "Entity Engine (DB Abstraction)",
        ofbizTech: "entitymodel.xml + GenericDelegator & GenericValue ORM",
        fastapiEquivalent: "SQLAlchemy 2.0 Mapped[...] + PostgreSQL core schema",
        summaryBn:
            "ডাটাবেজ-স্বাধীন ORM স্তর। XML ডেফিনিশন থেকে PostgreSQL, MySQL, MariaDB বা Derby-তে টেবিল, ফরেন কি, ভিউ-এনটিটি, কানেকশন পুল এবং ডিস্ট্রিবিউটেড ক্যাশ পরিচালনা করে।",
        keyFiles: ["entitymodel.xml", "entitygroup.xml", "entityengine.xml"],
    },
    {
        id: "widget",
        step: "04",
        name: "Widget Framework & Plugins",
        ofbizTech: "Screen / Form / Menu Widgets + FreeMarker (.ftl) + plugins/",
        fastapiEquivalent: "Next.js / React SSR + Modular Plugin Services",
        summaryBn:
            "ডিক্লেয়ারেটিভ XML স্ক্রিন, ফর্ম ও মেনু উইজেট + FreeMarker টেমপ্লেট দিয়ে পেজিনেশন ও ভ্যালিডেশনসহ UI তৈরি করে এবং `plugins/` দিয়ে কোর কোড না ছুঁয়ে এক্সটেনশন যোগ করা যায়।",
        keyFiles: ["ofbiz-component.xml", "*Screens.xml", "*Forms.xml", "plugins/"],
    },
];

export const OFBIZ_OFFICIAL_MODULES: OfbizOfficialModule[] = [
    {
        code: "ACCTG",
        name: "Accounting (GL, AR, AP, Fixed Assets)",
        nameBn: "অ্যাকাউন্টিং, জেনারেল লেজার ও অ্যাসেট",
        capabilitiesBn:
            "চার্ট অব অ্যাকাউন্টস (GL), ইনভয়েসিং (AR/AP), পেমেন্ট অ্যাপ্লিকেশন, বাজেট, ফিক্সড অ্যাসেট ডেপ্রিসিয়েশন এবং মাল্টি-কোম্পানি লেজার পোস্টিং।",
        domainKeys: ["accounting", "agreement"],
    },
    {
        code: "OMS",
        name: "Order Management, Storefront & ePOS",
        nameBn: "অর্ডার ম্যানেজমেন্ট ও ই-কমার্স",
        capabilitiesBn:
            "মাল্টি-চ্যানেল সেলস ও পারচেজ অর্ডার, কোটেশন, রিটার্ন (RMA), ড্রপ-শিপিং, শপিং কার্ট এবং রিটেইল ePOS লেনদেন।",
        domainKeys: ["order"],
    },
    {
        code: "CATALOG",
        name: "Product Catalog & Pricing Rules",
        nameBn: "ক্যাটালগ, ভ্যারিয়েন্ট ও প্রাইসিং",
        capabilitiesBn:
            "ভার্চুয়াল-ভ্যারিয়েন্ট পণ্য, প্রাইস রুল ও প্রোমোশন, সাবস্ক্রিপশন, সাপ্লায়ার প্রোডাক্ট ও স্টোরফ্রন্ট কনফিগারেশন।",
        domainKeys: ["product"],
    },
    {
        code: "WMS",
        name: "Warehouse, Facility & Fulfillment",
        nameBn: "ওয়্যারহাউস (WMS) ও শিপমেন্ট",
        capabilitiesBn:
            "QOH ও ATP ডুয়েল ইনভেন্টরি, গুদাম লোকেশন, পিকলিস্ট, প্যাকিং, কুরিয়ার শিপমেন্ট রাউট ও অটো রিপ্লেনিশমেন্ট।",
        domainKeys: ["facility", "shipment"],
    },
    {
        code: "MRP",
        name: "Manufacturing, BOM & Execution (MES)",
        nameBn: "ম্যানুফ্যাকচারিং ও MRP",
        capabilitiesBn:
            "মাল্টি-লেভেল BOM, প্রোডাকশন রান, রাউটিং টাস্ক, ক্যাপাসিটি প্ল্যানিং, MRP ইভেন্ট এবং কাঁচামাল-টু-ফিনিশড গুড রূপান্তর।",
        domainKeys: ["manufacturing", "workeffort"],
    },
    {
        code: "CRM",
        name: "Party, CRM, Contacts & SFA",
        nameBn: "পার্টি (UDM), CRM ও ক্যাম্পেইন",
        capabilitiesBn:
            "ইউনিভার্সাল পার্টি মডেল (ব্যক্তি/প্রতিষ্ঠান), রোল হায়ারার্কি, ঠিকানা/টেলিকম, সেলস লিড, অপরচুনিটি এবং মার্কেটিং ক্যাম্পেইন।",
        domainKeys: ["party", "contact", "marketing"],
    },
    {
        code: "HR",
        name: "Human Resources & WorkEffort",
        nameBn: "মানবসম্পদ (HR), পেরোল ও প্রজেক্ট",
        capabilitiesBn:
            "নিয়োগ ও ইন্টারভিউ, এমপ্লয়মেন্ট চুক্তি, পে-গ্রেড ও স্যালারি স্টেপ, টাইমশিট, ছুটি ও পারফরম্যান্স রিভিউ।",
        domainKeys: ["humanres", "workeffort"],
    },
    {
        code: "CMS",
        name: "Content Management, Security & Foundation",
        nameBn: "CMS, সিকিউরিটি, জব ইঞ্জিন ও কমন ফ্রেমওয়ার্ক",
        capabilitiesBn:
            "ডিজিটাল কনটেন্ট ও সার্ভে, RBAC সিকিউরিটি গ্রুপ, জিও/কারেন্সি/UOM সীড ডেটা, জব শিডিউলার এবং ইউজার প্রেফারেন্স।",
        domainKeys: ["content", "security", "common", "entity", "preference"],
    },
];

export const OFBIZ_WEBAPP_MOUNTS: OfbizWebAppMount[] = [
    {
        mount: "/partymgr",
        title: "Party Manager & CRM",
        domainKey: "party",
        roleBn: "কাস্টমার, সাপ্লায়ার, এমপ্লয়ি ও রোল/ঠিকানা পরিচালনা",
    },
    {
        mount: "/catalog",
        title: "Catalog Manager (PIM)",
        domainKey: "product",
        roleBn: "প্রোডাক্ট, ক্যাটাগরি, ভ্যারিয়েন্ট, প্রাইস রুল ও প্রোমোশন",
    },
    {
        mount: "/ordermgr",
        title: "Order Manager",
        domainKey: "order",
        roleBn: "সেলস/পারচেজ অর্ডার, কোটেশন, রিটার্ন ও অপ্রুভাল",
    },
    {
        mount: "/facility",
        title: "Facility & WMS",
        domainKey: "facility",
        roleBn: "ওয়্যারহাউস স্টক (QOH/ATP), পিকলিস্ট, প্যাকিং ও শিপমেন্ট",
    },
    {
        mount: "/accounting",
        title: "Accounting & General Ledger",
        domainKey: "accounting",
        roleBn: "GL অ্যাকাউন্ট, ইনভয়েস, পেমেন্ট ও ফিক্সড অ্যাসেট",
    },
    {
        mount: "/manufacturing",
        title: "Manufacturing & MRP",
        domainKey: "manufacturing",
        roleBn: "BOM এক্সপ্লোশন, প্রোডাকশন রান ও রাউটিং প্ল্যান",
    },
    {
        mount: "/humanres",
        title: "Human Resources",
        domainKey: "humanres",
        roleBn: "এমপ্লয়মেন্ট, পে-গ্রেড, টাইমশিট ও ছুটি ব্যবস্থাপনা",
    },
    {
        mount: "/webtools",
        title: "WebTools Admin & Entity Engine",
        domainKey: "entity",
        roleBn: "XML ইমপোর্ট/এক্সপোর্ট, এনটিটি রেফারেন্স, ক্যাশ ও জব মনিটর",
    },
];

export const OFBIZ_GRADLE_QUICKSTART = `# 1. Initialize Gradle wrapper (Unix/macOS)
./gradle/init-gradle-wrapper.sh

# 2. Clean, build & load seed + demo data (or loadSeed for prod)
./gradlew cleanAll loadAll

# 3. Start Apache OFBiz 24.09 server (Java 17 JDK required)
./gradlew ofbiz

# 4. Run integration tests & open backend UI / WebTools
./gradlew testIntegration
# Web UI: https://localhost:8443/accounting  |  /partymgr  |  /webtools`;

export const OFBIZ_DOMAIN_MODULE_MAP: Record<
    string,
    { officialModule: string; componentDir: string; notesBn: string }
> = {
    party: {
        officialModule: "applications/party + applications/marketing (CRM)",
        componentDir: "party",
        notesBn:
            "Len Silverston-এর Universal Data Model (Data Model Resource Book) ভিত্তিক কোর পার্টি, রোল ও রিলেশনশিপ ইঞ্জিন।",
    },
    product: {
        officialModule: "applications/product (Catalog & Promo Engine)",
        componentDir: "product",
        notesBn:
            "ভার্চুয়াল-ভ্যারিয়েন্ট প্রোডাক্ট, ফিচার, ক্যাটালগ ক্যাটাগরি, প্রাইস রুল, প্রোমোশন ও স্টোরফ্রন্ট পরিচালনা করে।",
    },
    facility: {
        officialModule: "applications/product (Facility & Inventory)",
        componentDir: "facility",
        notesBn:
            "ওয়্যারহাউস (WMS), বিন লোকেশন, QOH/ATP ইনভেন্টরি লেজার, ট্রান্সফার এবং স্টক ভ্যারিয়েন্স পরিচালনা করে।",
    },
    order: {
        officialModule: "applications/order + plugins/ecommerce & webpos",
        componentDir: "order",
        notesBn:
            "মাল্টি-চ্যানেল সেলস/পারচেজ অর্ডার, কোট, কার্ট, রিজার্ভেশন, রিটার্ন ও শপিং লিস্ট ওয়ার্কফ্লো পরিচালনা করে।",
    },
    shipment: {
        officialModule: "applications/product (Shipment & Fulfillment)",
        componentDir: "shipment",
        notesBn:
            "পিকলিস্ট, প্যাকিং, কুরিয়ার ক্যারিয়ার রেট, ডেলিভারি রুট সেগমেন্ট এবং আইটেম ইস্যুয়েন্স পরিচালনা করে।",
    },
    accounting: {
        officialModule: "applications/accounting (GL, AR, AP, Fixed Assets)",
        componentDir: "accounting",
        notesBn:
            "ডাবল-এন্ট্রি জেনারেল লেজার, ইনভয়েস, পেমেন্ট অ্যাপ্লিকেশন, ট্যাক্স অথরিটি, বাজেট ও ফিক্সড অ্যাসেট পরিচালনা করে।",
    },
    contact: {
        officialModule: "applications/party (ContactMech Engine)",
        componentDir: "contact",
        notesBn:
            "পোস্টাল ঠিকানা, ফোন, ইমেইল এবং পার্টি/অর্ডার/ফ্যাসিলিটির সাথে সময়-ভিত্তিক যোগাযোগ মাধ্যম যুক্ত করে।",
    },
    agreement: {
        officialModule: "applications/accounting + party (Contracts)",
        componentDir: "agreement",
        notesBn:
            "কাস্টমার/সাপ্লায়ার চুক্তি, SLA শর্ত, ভৌগোলিক সীমা এবং প্রাইস/কমিশন অ্যাগ্রিমেন্ট পরিচালনা করে।",
    },
    content: {
        officialModule: "applications/content (CMS, Forums, Surveys)",
        componentDir: "content",
        notesBn:
            "ডিজিটাল অ্যাসেট, ডকুমেন্ট ভার্সনিং, ফুল-টেক্সট কীওয়ার্ড ইনডেক্সিং, ওয়েব কন্টেন্ট এবং ডাইনামিক সার্ভে পরিচালনা করে।",
    },
    workeffort: {
        officialModule: "applications/workeffort + projectmgr + scrum",
        componentDir: "workeffort",
        notesBn:
            "প্রজেক্ট টাস্ক, ক্যালেন্ডার ইভেন্ট, টাইমশিট, প্রোডাকশন রান টাস্ক এবং ফিক্সড অ্যাসেট মেইনটেন্যান্স পরিচালনা করে।",
    },
    humanres: {
        officialModule: "applications/humanres (HR & Payroll)",
        componentDir: "humanres",
        notesBn:
            "পজিশন, রিক্রুটমেন্ট, এমপ্লয়মেন্ট, পে-গ্রেড, ছুটি, দক্ষতা, প্রশিক্ষণ এবং পারফরম্যান্স রিভিউ পরিচালনা করে।",
    },
    marketing: {
        officialModule: "applications/marketing (CRM / SFA / Tracking)",
        componentDir: "marketing",
        notesBn:
            "মার্কেটিং ক্যাম্পেইন, ট্র্যাকিং কোড, কন্টাক্ট লিস্ট, অ্যাফিলিয়েট ও সেলস ফোর্স অটোমেশন পরিচালনা করে।",
    },
    security: {
        officialModule: "framework/security (UserLogin & Permission RBAC)",
        componentDir: "security",
        notesBn:
            "`user_login`, সিকিউরিটি গ্রুপ, গ্রানুলার পারমিশন (২৯৩টি সীড পারমিশন), সেশন হিস্ট্রি ও X.509 অথেনটিকেশন পরিচালনা করে।",
    },
    manufacturing: {
        officialModule: "applications/manufacturing (MRP & Shop Floor)",
        componentDir: "manufacturing",
        notesBn:
            "BOM এক্সপ্লোশন, MRP রান ইভেন্ট, টেকনিক্যাল শপ-ফ্লোর ক্যালেন্ডার এবং কস্ট-কম্পোনেন্ট ক্যালকুলেশন পরিচালনা করে।",
    },
    common: {
        officialModule: "framework/common + cross-module anchor entities",
        componentDir: "common",
        notesBn:
            "স্ট্যাটাস ট্রানজিশন (`status_item` / `status_valid_change`), `uom`, `geo`, কারেন্সি, `invoice`, `shipment` ও কমন ফাউন্ডেশন টেবিল।",
    },
    entity: {
        officialModule: "framework/entity + framework/service (JobSandbox)",
        componentDir: "entity",
        notesBn:
            "এনটিটি সিকোয়েন্স জেনারেটর (`sequence_value_item`), অ্যাসিনক্রোনাস জব শিডিউলার (`job_sandbox`), সিঙ্ক ও টেন্যান্ট কনফিগ।",
    },
    preference: {
        officialModule: "framework/common (UserPreference)",
        componentDir: "preference",
        notesBn:
            "লগইন করা ইউজারের ডিফল্ট ফ্যাসিলিটি, ভিজ্যুয়াল থিম, ভাষা ও ওয়েব পোর্টাল প্রেফারেন্স সংরক্ষণ করে।",
    },
};

export const OFBIZ_RELEASE_2409_HIGHLIGHTS = [
    { label: "রিলিজ ব্রাঞ্চ", value: "24.09 Series (LTS / Feature-Frozen)" },
    { label: "লাইসেন্স", value: "Apache License 2.0 (Zero Vendor Lock-in)" },
    { label: "জাভা ও বিল্ড", value: "Java 17 (JDK) + Gradle Build System" },
    { label: "ডাটা মডেল ভিত্তি", value: "Len Silverston — Data Model Resource Book" },
    { label: "ইন্টিগ্রেশন", value: "REST, SOAP, XML-RPC, OAuth & plugins/ Extensibility" },
    { label: "গভর্ন্যান্স", value: "Apache Software Foundation Top-Level Project (Since 2006)" },
];

export const OFBIZ_OFFICIAL_RESOURCES: OfbizOfficialResource[] = [
    {
        label: "Apache OFBiz Home",
        url: "https://ofbiz.apache.org/",
        noteBn: "অফিসিয়াল হোমপেজ, বিজনেস ফিচার ও প্রজেক্ট ওভারভিউ",
    },
    {
        label: "Downloads & 24.09 Releases",
        url: "https://ofbiz.apache.org/download.html",
        noteBn: "স্টেবল ২৪.০৯ রিলিজ ডাউনলোড, রিলিজ নোট ও সিকিউরিটি অ্যাডভাইজরি",
    },
    {
        label: "Official Documentation",
        url: "https://ofbiz.apache.org/documentation.html",
        noteBn: "ইউজার ম্যানুয়াল, এন্ড-টু-এন্ড বিজনেস গাইড ও API রেফারেন্স",
    },
    {
        label: "Developer Resources",
        url: "https://ofbiz.apache.org/developers.html",
        noteBn: "Gradle সেটআপ, Entity/Service Engine ডেভেলপার ডকুমেন্টেশন",
    },
    {
        label: "Data Model Wiki (Confluence)",
        url: "https://cwiki.apache.org/confluence/display/OFBIZ/Data+Model",
        noteBn: "অফিসিয়াল UDM ডায়াগ্রাম, এনটিটি চার্ট ও ডোমেন রেফারেন্স",
    },
];
