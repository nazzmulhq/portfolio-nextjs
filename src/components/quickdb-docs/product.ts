/** Product facts shared by the QuickDB user guide: supported engines and install links. */

interface DbCategory {
    label: string;
    icon: string;
    items: string[];
}

export const DB_CATEGORIES: DbCategory[] = [
    {
        label: "MySQL family",
        icon: "M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 5.625c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125",
        items: [
            "MySQL",
            "MariaDB",
            "TiDB",
            "SingleStore",
            "StarRocks",
            "Apache Doris",
        ],
    },
    {
        label: "PostgreSQL family",
        icon: "M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 5.625c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125",
        items: [
            "PostgreSQL",
            "CockroachDB",
            "Timescale",
            "Amazon Redshift",
            "Greenplum",
            "QuestDB",
            "RisingWave",
            "YugabyteDB",
            "KingbaseES",
            "Netezza",
            "PGlite",
        ],
    },
    {
        label: "SQL Server family",
        icon: "M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 5.625c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125",
        items: [
            "SQL Server",
            "Azure SQL",
            "Azure Synapse",
            "SAP ASE (Sybase)",
            "Microsoft Fabric",
        ],
    },
    {
        label: "SQLite family",
        icon: "M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 5.625c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125",
        items: ["SQLite", "libSQL (Turso)", "Cloudflare D1"],
    },
    {
        label: "Other relational",
        icon: "M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 5.625c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125",
        items: [
            "Oracle",
            "IBM DB2",
            "IBM i",
            "SAP HANA",
            "Teradata",
            "InterSystems IRIS",
            "Vertica",
            "Firebird",
            "Dameng",
            "Exasol",
            "H2",
            "Apache Derby",
            "Microsoft Access",
        ],
    },
    {
        label: "Analytics / Warehouse",
        icon: "M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z",
        items: [
            "ClickHouse",
            "DuckDB",
            "MotherDuck",
            "DuckLake",
            "Snowflake",
            "BigQuery",
            "Databricks",
            "Trino",
            "Amazon Athena",
            "Apache Druid",
            "Apache Pinot",
            "Apache Hive",
            "Apache Impala",
        ],
    },
    {
        label: "Document",
        icon: "M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z",
        items: [
            "MongoDB",
            "CouchDB",
            "Couchbase",
            "RavenDB",
            "Firebase Firestore",
            "Dataverse",
        ],
    },
    {
        label: "Key-value / Cache",
        icon: "M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z",
        items: ["Redis", "Memcached", "Aerospike", "Amazon DynamoDB"],
    },
    {
        label: "Wide-column",
        icon: "M3.75 3v18m6-18v18m6-18v18M2.25 3.75h19.5",
        items: ["Cassandra", "ScyllaDB", "Google Spanner"],
    },
    {
        label: "Graph",
        icon: "M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z",
        items: ["Neo4j", "Memgraph", "TypeDB"],
    },
    {
        label: "Search",
        icon: "M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z",
        items: ["Elasticsearch", "OpenSearch"],
    },
    {
        label: "Time-series",
        icon: "M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z",
        items: ["InfluxDB"],
    },
    {
        label: "Multi-model",
        icon: "M6.429 9.75L2.25 12l4.179 2.25m0-4.5l5.571 3 5.571-3m-11.142 0L2.25 7.5 12 2.25l9.75 5.25-4.179 2.25m0 0L21.75 12l-4.179 2.25m0 0l4.179 2.25L12 21.75 2.25 16.5l4.179-2.25m11.142 0l-5.571 3-5.571-3",
        items: ["SurrealDB"],
    },
    {
        label: "Vector",
        icon: "M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z",
        items: [
            "Qdrant",
            "Milvus",
            "Pinecone",
            "Weaviate",
            "ChromaDB",
            "LanceDB",
        ],
    },
    {
        label: "Streaming",
        icon: "M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5",
        items: ["Apache Kafka", "RabbitMQ"],
    },
    {
        label: "Files",
        icon: "M3.75 9.776c.112-.017.227-.026.344-.026h15.812c.117 0 .232.009.344.026m-16.5 0a2.25 2.25 0 00-1.883 2.542l.857 6a2.25 2.25 0 002.227 1.932H19.05a2.25 2.25 0 002.227-1.932l.857-6a2.25 2.25 0 00-1.883-2.542m-16.5 0V6a2.25 2.25 0 012.25-2.25h3.879a1.5 1.5 0 011.06.44l2.122 2.12a1.5 1.5 0 001.06.44h5.379a2.25 2.25 0 012.25 2.25v.776",
        items: ["CSV", "Excel", "Parquet", "Avro", "Apache Iceberg"],
    },
    {
        label: "SaaS",
        icon: "M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21",
        items: ["Salesforce"],
    },
];

export const LINKS = {
    marketplace:
        "https://marketplace.visualstudio.com/items?itemName=QuickDB.quickdb",
    openVsx: "https://open-vsx.org/extension/quickdb/quickdb",
    /** Opens QuickDB's page inside VS Code (the link the Marketplace's own Install button uses). */
    vscodeInstall: "vscode:extension/QuickDB.quickdb",
    /** The same for Cursor, which installs from Open VSX. */
    cursorInstall: "cursor:extension/quickdb.quickdb",
    /** Terminal install; Cursor, Windsurf and VSCodium take the same flags with their own command. */
    cliInstall: "code --install-extension quickdb.quickdb",
};
