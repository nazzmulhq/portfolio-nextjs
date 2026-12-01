const info = {
    me: {
        name: "Nazmul Haque",
        title: "Senior Software Specialist",
        email: "nazmul2018s@gmail.com",
        phone: "+8801893585697",
        whatsapp: "+8801917003822",
        experience: "4+ years",
        image: "/images/person.png",
        mysite: "https://nazzmulhaque.vercel.app",
        linkedin: "https://www.linkedin.com/in/nazzmulhq/",
        github: "https://www.github.com/nazzmulhq",
        resume: "/doc/Nazmul_Haque_CV.pdf",
    },
    skills: [
        "JavaScript",
        "TypeScript",
        "Python",
        "Go (beginner)",
        "React.js",
        "Next.js",
        "Nest.js",
        "FastAPI",
        "Django",
        "TailwindCSS",
        "Ant Design",
        "Docker",
        "Kubernetes",
        "Microservices",
    ],
    // ── Home page only (the CV reads `skills`, `experience`, `education`, `works`) ──
    hero: {
        role: "Full-stack engineer working in Python and TypeScript.",
        intro: "I build FastAPI and Django back ends, NestJS microservices, and the Next.js apps that sit on top of them — from enterprise ERP modules to multi-tenant SaaS.",
        position: "Senior Software Specialist at SSL Wireless, Dhaka",
        // `count` animates up from zero; `suffix` is appended after it.
        facts: [
            {
                count: 4,
                suffix: "+ yrs",
                label: "shipping production software",
            },
            { count: 4, suffix: " roles", label: "across four companies" },
            { count: 36, suffix: "+", label: "payment gateways integrated" },
            { count: 4, suffix: "", label: "open-source dev tools published" },
        ],
    },
    // Featured on the home page: the Python packages I reach for, and what for.
    pythonStack: [
        {
            name: "FastAPI",
            note: "Async REST APIs with typed request and response models",
        },
        {
            name: "Django",
            note: "Django REST Framework for ERP and admin-heavy domains",
        },
        {
            name: "Pydantic",
            note: "Validation and settings at every service boundary",
        },
        {
            name: "SQLAlchemy",
            note: "ORM and query layer over PostgreSQL and MySQL",
        },
        {
            name: "Celery",
            note: "Background jobs and scheduled tasks backed by Redis",
        },
        {
            name: "pytest",
            note: "Unit and API tests that run in CI on every push",
        },
    ],
    // Grouped view for the home page — the category is information, where a
    // flat list of pills is just decoration.
    skillGroups: [
        {
            label: "Frontend",
            items: [
                "React.js",
                "Next.js",
                "Redux Toolkit",
                "TailwindCSS",
                "Ant Design",
            ],
        },
        {
            label: "Node.js back end",
            items: ["Nest.js", "Node.js", "REST APIs", "Microservices"],
        },
        { label: "Data", items: ["PostgreSQL", "MySQL", "MongoDB", "Redis"] },
        {
            label: "DevOps",
            items: ["Docker", "Kubernetes", "GitHub Actions", "CI/CD", "Linux"],
        },
        {
            label: "Languages",
            items: [
                "Python",
                "TypeScript",
                "JavaScript",
                "SQL",
                "Go (beginner)",
            ],
        },
    ],
    experience: [
        {
            icon: "https://img.icons8.com/ios/50/000000/react-native.png",
            title: "Senior Software Specialist",
            address: "Borak Zahir Tower, Kawran Bazar, Dhaka 1205",
            company: "SSL Wireless Ltd.",
            date: "Oct 2023 - Present",
            description: [
                "Architected Zcommerz multi-tenant E-Commerce SaaS with customizable storefronts, catalog builder, and 36+ payment gateway integrations.",
                "Engineered Enterprise ERP Production Planning & Manufacturing modules for batch execution, factory floor stage tracking, machine runtimes, and daily output.",
                "Built Enterprise ERP Inventory module for central warehouse & raw material tracking, batch movements, stock allocations, lot tracing, and automated stock reconciliation & audits.",
                "Engineered SSL Wireless LMS platform with course builder, student enrollment, quizzes, and certificates.",
            ],
            problemSolved:
                "Architected Zcommerz multi-tenant store builder, modular Enterprise ERP across production planning & inventory, and high-scale LMS platforms with Next.js (14/16), NestJS, Redux Toolkit, TailwindCSS, Ant Design, Docker, Kubernetes, and automated CI/CD pipelines.",
            technologies: [
                "Next.js 16",
                "NestJS",
                "TypeScript",
                "Ant Design",
                "TailwindCSS",
                "Docker",
                "Kubernetes",
                "GitHub Actions",
                "Redux Toolkit",
            ],
        },
        {
            icon: "https://img.icons8.com/ios/50/000000/react-native.png",
            title: "Software Engineer",
            company: "APSIS Solutions Ltd.",
            date: "Nov 2022 - Oct 2023",
            address: "Ahmed Tower, 30 Kemal Ataturk Ave, Dhaka 1213",
            description: [
                "Delivered enterprise e-Tender platform for tender publishing, vendor RFQ bids, evaluations, CS generation, and contract awarding.",
                "Engineered Banking ERP Procurement & Inventory modules for requisitions, multi-tier approvals, warehouse dispatches, and asset tagging.",
                "Built Banking ERP Transportation module for fleet logistics, vehicle requisitions, driver scheduling, and fuel tracking.",
            ],
            problemSolved:
                "Architected high-throughput e-Tender & Banking ERP microservices with NestJS, Knex ORM, Redis & PostgreSQL, eliminating database deadlocks during concurrent bidding and transaction workflows.",
            technologies: [
                "Next.js",
                "NestJS",
                "TypeScript",
                "PostgreSQL",
                "Redis",
                "Ant Design",
                "TailwindCSS",
                "Knex ORM",
                "Microservices",
            ],
        },
        {
            icon: "https://img.icons8.com/ios/50/000000/react-native.png",
            title: "Software Engineer",
            company: "mPower Social Enterprises Ltd.",
            date: "Nov 2021 - Nov 2022",
            address:
                "Level 10 House 77, Nur Empori, Road 11 Banani Bridge, Dhaka 1213",
            description: [
                "Built AI Cattle Muzzle Biometric Verification system for livestock insurers to prevent fraudulent claims.",
                "Delivered Agri-Tech farming platform with crop sowing calendars, weather forecasts, and pest diagnosis.",
                "Engineered crop harvesting advisory and scheduling modules to optimize harvest timing and crop yields.",
            ],
            problemSolved:
                "Delivered AI cattle muzzle biometric verification and full-cycle agri-tech advisory platform for farmers using Python (FastAPI/Django) backend, React admin portal, and mobile APIs.",
            technologies: [
                "Python",
                "FastAPI",
                "Django",
                "React.js",
                "TypeScript",
                "PostgreSQL",
                "Redux",
                "Material-UI",
                "REST APIs",
                "Docker",
            ],
        },
        {
            icon: "https://img.icons8.com/ios/50/000000/react-native.png",
            title: "Associate Software Engineer",
            address: "Komlapur, Dhaka",
            company: "ROTech Ltd.",
            date: "Jul 2021 - Nov 2021 (Internship)",
            description: [
                "Developed Enterprise ERP Raw Material module for yarn, dye, and chemical inventory tracking.",
                "Implemented Material Requirements Planning (MRP) and multi-level BOM for manufacturing production orders.",
                "Automated purchase requisition and purchase order (PO) workflows for manufacturing operations.",
            ],
            problemSolved:
                "Automated Enterprise ERP raw material tracking, multi-level BOM calculations, and purchase order workflows using Django REST framework and PostgreSQL.",
            technologies: [
                "Python",
                "Django",
                "PostgreSQL",
                "JavaScript",
                "HTML5/CSS3",
                "Git",
                "RESTful APIs",
            ],
        },
    ],
    education: [
        {
            title: "Daffodil International University",
            for_pdf_title: "Daffodil International University",
            degree: "Bachelor of Science in Computer Science and Engineering",
            for_pdf_degree: "B.Sc. in CSE",
            date: "2016 - 2020",
        },
        {
            title: "Meherpur College of Engineering & Technology",
            for_pdf_title: "Meherpur College of Eng. & Tech.",
            degree: "Diploma in Computer Engineering",
            for_pdf_degree: "Diploma in Computer Engineering",
            date: "2012 - 2016",
        },
        {
            title: "Kobi Nazrul Shikkha Manzil",
            for_pdf_title: "Kobi Nazrul Shikkha Manzil",
            degree: "Secondary School Certificate",
            for_pdf_degree: "SSC",
            date: "2010 - 2012",
        },
    ],
    works: [
        {
            imageOrVideo: "/images/quickdb.png",
            title: "VS Code Extension — QuickDB",
            technologies: [
                "TypeScript",
                "VS Code API",
                "Node.js",
                "SQL",
                "MongoDB",
                "Redis",
            ],
            description: [
                "DataGrip-inspired database management extension for Visual Studio Code.",
                "Browse tables, run queries, manage schemas, and visualize ERDs from the editor.",
                "Supports SQLite, MySQL, PostgreSQL, MongoDB, and Redis with MCP server integration.",
            ],
            link: "/quickdb",
        },
        {
            imageOrVideo: "/images/zcommerz.jpg",
            title: "Built Zcommerz (E-commerce SaaS)",
            technologies: [
                "Next.js",
                "Nest.js",
                "TypeScript",
                "TailwindCSS",
                "PostgreSQL",
            ],
            description: [
                "Multi-tenant e-commerce builder platform empowering merchants to customize stores, manage products, and launch in minutes.",
                "Engineered a 4-step merchant onboarding flow, custom theme system, SSLCOMMERZ payments (36+ channels), and automated courier delivery.",
            ],
            link: "https://zcommerz.com",
        },
        {
            imageOrVideo: "/images/ssl-lms.png",
            title: "SSL Wireless LMS (E-Learning SaaS)",
            technologies: ["Next.js", "Nest.js"],
            description: ["Built a SaaS e-learning platform for SSL Wireless."],
            link: "https://lms.sslwireless.com/",
        },
        {
            imageOrVideo: "/images/quick-cicd.png",
            title: "CLI Tool — Quick Dockerize (quick-cicd)",
            technologies: [
                "Node.js",
                "TypeScript",
                "Docker",
                "GitHub Actions",
                "Shell",
            ],
            description: [
                "Automated CLI tool to containerize projects (Docker) and scaffold production CI/CD workflows for React, Next.js, NestJS, and Laravel.",
                "Generates optimized Dockerfiles, docker-compose, and multi-stage deployment pipelines in seconds via npx quick-cicd.",
            ],
            link: "/quick-cicd",
        },
    ],
};

export default info;
