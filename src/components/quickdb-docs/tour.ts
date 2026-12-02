/**
 * The docs home's feature tour: one screen recording per headline feature,
 * in the order a new user meets them. `clip` is an id from clips.ts; `slug`
 * is the guide page the card opens.
 */
export interface TourStop {
    clip: string;
    title: string;
    text: string;
    slug: string;
}

export const TOUR: TourStop[] = [
    {
        clip: "install",
        title: "Install in a minute",
        text: "Search the Extensions view for QuickDB, click Install, and its icon appears in the Activity Bar.",
        slug: "get-started/install",
    },
    {
        clip: "tour-connect",
        title: "Connect to any of 85 engines",
        text: "Pick the engine, fill in what it asks for, test the connection and save it.",
        slug: "connections/create",
    },
    {
        clip: "tour-browse",
        title: "Browse and filter tables",
        text: "Open a table from the sidebar and narrow it down with a filter expression.",
        slug: "data/table-viewer",
    },
    {
        clip: "tour-query",
        title: "Write SQL with autocomplete",
        text: "The console knows your schema: it suggests tables, columns and functions as you type.",
        slug: "query/console",
    },
    {
        clip: "tour-chart",
        title: "Chart any result",
        text: "Click Visualize on a result, then pick the fields, colours and chart type.",
        slug: "visualize/charts",
    },
    {
        clip: "tour-builder",
        title: "Build queries visually",
        text: "Add tables, tick columns, and QuickDB joins them through their foreign keys and writes the SQL.",
        slug: "query/builder",
    },
    {
        clip: "tour-erd",
        title: "See the schema as a diagram",
        text: "Every table with its keys and relationships, laid out for you and easy to rearrange.",
        slug: "schema/erd",
    },
    {
        clip: "tour-compare",
        title: "Compare two databases",
        text: "Line up a table in two databases and see which rows were added, removed or changed.",
        slug: "data/compare",
    },
    {
        clip: "tour-dashboard",
        title: "Dashboards of live charts",
        text: "Boards of charts, tables and KPI cards, each running its own query.",
        slug: "visualize/dashboards",
    },
    {
        clip: "tour-jobs",
        title: "Schedule SQL, watch servers",
        text: "Run SQL on a schedule with a history of every run, and chart a server's load over time.",
        slug: "tools/jobs",
    },
];
