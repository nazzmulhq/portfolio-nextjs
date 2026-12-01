import type { DocSection } from "../types";

export const VISUALIZE: DocSection = {
    title: "Visualize",
    pages: [
        {
            slug: "visualize/charts",
            title: "Create a chart",
            lead: "Turn any query result into a chart: QuickDB picks sensible fields, you choose from 255 chart styles, and export it as PNG, SVG or HTML.",
            blocks: [
                { t: "h2", text: "From a query to a chart" },
                {
                    t: "p",
                    text: "This example charts units sold per category per month from the sample shop database.",
                },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Run a query in the console",
                            body: "Any SELECT works {{1}}. For a time series, return one column for the time (here `month`), one for the group (`category`) and one number (`units`). When the rows are back, click **Visualize** {{2}} above the result.",
                            shot: "viz-01-from-console",
                        },
                        {
                            title: "Check the chart QuickDB picked",
                            body: "The Visualization panel opens with the result loaded. It chooses a chart type {{1}} and the **X field** {{2}} and **Y field** {{3}} from the column types, and draws a live preview {{5}}. Type a title in the header {{4}}; the row count is shown next to **Preview canvas**.",
                            shot: "viz-02-panel",
                        },
                        {
                            title: "Split it by a third column",
                            body: "Set **Group / Color field** {{1}} to `category`. Each column of the chart now stacks one colored segment per category, with a legend.",
                            shot: "viz-03-grouped",
                        },
                        {
                            title: "Try another chart type",
                            body: "Click **Chart type** and type to search {{1}}: every style has a thumbnail. Pick **Series Line plot** for one line per category.",
                            shot: "viz-04-type-picker",
                        },
                        {
                            title: "Read the result",
                            body: "The preview redraws instantly; the fields you set are kept when they fit the new type. Hover a point for its values, and drag the slider under the chart to zoom into a range.",
                            shot: "viz-05-line",
                        },
                    ],
                },
                { t: "h2", text: "Browse the visual gallery" },
                {
                    t: "p",
                    text: "Prefer to choose by picture? Click **Browse visual gallery →** next to Chart type. Filter by category {{1}} or search {{2}}; selecting a template shows the fields it expects {{3}} and an example row. Click **Apply Template** {{4}} to use it. The [chart gallery](/quickdb/docs/visualize/gallery) page shows every style.",
                },
                { t: "shot", id: "viz-06-gallery" },
                { t: "h2", text: "Fields and aggregation" },
                {
                    t: "table",
                    head: ["Field", "Used for"],
                    rows: [
                        [
                            "**X field**",
                            "The category or time axis (columns, bars, lines, areas).",
                        ],
                        ["**Y field**", "The number to plot."],
                        [
                            "**Group / Color field**",
                            "Splits the data into series or slices, each with its own color.",
                        ],
                        [
                            "**Angle field**",
                            "The value of each slice in pie, donut and rose charts.",
                        ],
                        [
                            "**Aggregation**",
                            "Combines rows that share the same X (and group): **sum**, **count**, **mean**, **median**, **min** or **max**. Use it when the query returns raw rows rather than totals.",
                        ],
                        [
                            "**X / Y axis label**, **Width**, **Height**",
                            "Override the automatic labels and size.",
                        ],
                    ],
                },
                {
                    t: "p",
                    text: "**Swap** in the toolbar swaps the X and Y fields (turning columns into bars), and the reset button returns to the fields QuickDB first picked.",
                },
                { t: "h2", text: "Style & Options" },
                {
                    t: "p",
                    text: "Click **Add option** {{2}} to add guided settings: chart title and subtitle, legend position, data labels, colors and gradients, gridlines, axis formats, radius, smoothing, animation and more (about 29, depending on the chart type). Search them {{1}}; each one you add appears in the panel with its own control and updates the preview live. Remove one with its trash icon.",
                },
                { t: "shot", id: "viz-07-options" },
                {
                    t: "tip",
                    text: "For complete control, **JSON Editor** shows the full chart specification and lets you override any part of it. **Copy Spec** copies it.",
                },
                { t: "h2", text: "Save and export" },
                {
                    t: "list",
                    items: [
                        "**Save** stores the chart (query result, fields and styling) under a name; saved charts are listed in the panel so you can reopen them.",
                        "**Download** saves it as **PNG**, **SVG**, a standalone **HTML** page, or the chart's **JSON** spec.",
                        "The sun and moon buttons next to **JSON Editor** switch the chart between a light and a dark background before you export.",
                    ],
                },
                { t: "shot", id: "viz-08-download" },
                { t: "h2", text: "Other ways to open it" },
                {
                    t: "list",
                    items: [
                        "**Visualize** in the [Query Builder](/quickdb/docs/query/builder) toolbar.",
                        "**QuickDB: Open Visualization**, then **Load Examples** to explore with sample data.",
                        "From an AI agent: QuickDB's MCP tools `quickdb_visualize_query` and `quickdb_visualize_data` draw charts on request (see [MCP](/quickdb/docs/mcp/setup)).",
                    ],
                },
            ],
        },
        {
            slug: "visualize/gallery",
            title: "Chart gallery",
            lead: "Every chart style that ships with a picture in QuickDB, grouped by family. Find one you like, then pick it by name in the Visualization panel or a dashboard widget.",
            blocks: [
                {
                    t: "p",
                    text: "These thumbnails come from QuickDB's own gallery. In the Visualization panel, type a style's name in **Chart type** or open **Browse visual gallery →** to apply it to your data. Charts in the **Relations & graphs** group (trees, mind maps, flow and network graphs) expect source and target fields rather than X and Y.",
                },
                { t: "gallery" },
            ],
        },
        {
            slug: "visualize/dashboards",
            title: "Dashboards",
            lead: "Put charts, tables and KPI cards on one board. Each widget runs its own query, and the board can refresh itself.",
            blocks: [
                {
                    t: "shot",
                    id: "dash-01-board",
                    caption:
                        "A **Sales overview** board: two KPI cards, a chart and a table, each with its own SQL.",
                },
                { t: "h2", text: "Build a dashboard" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Create it",
                            body: "Run **QuickDB: Dashboards** (or click **Dashboard** at the top of the Tools view) and click **New dashboard**. Give it a name {{1}}. The toolbar has **+ Chart**, **+ Table** and **+ Card** {{2}} and **Save** {{3}}.",
                            shot: "dash-02-new",
                        },
                        {
                            title: "Add a KPI card",
                            body: "Click **+ Card**. Enter a title, choose the connection, and write a query that returns one number {{1}}, for example `SELECT ROUND(SUM(total), 2) AS revenue FROM orders WHERE status <> 'cancelled'`. Click **Run query → load fields & preview** {{2}}, pick the value field, format and label, then **Save widget** {{3}}.",
                            shot: "dash-03-card",
                        },
                        {
                            title: "Add a chart",
                            body: "Click **+ Chart**, write the query (for example orders per month), run it, then pick a **Chart type** from the same gallery as the Visualization panel and choose the category and value fields. The preview on the right updates as you go.",
                            shot: "dash-04-chart",
                        },
                        {
                            title: "Add a table",
                            body: "Click **+ Table** for a query whose rows should be shown as they are, such as the top customers by spend.",
                        },
                        {
                            title: "Arrange the widgets",
                            body: "Each widget has a width (¼, ½, ¾ or full) and a height in its header. Drag a widget by its handle (⠿) to move it on the 12-column grid. **Edit** reopens its settings; **✕** removes it.",
                        },
                        {
                            title: "Save",
                            body: "Click **Save**. Reopening the board runs every widget against the live database again.",
                        },
                    ],
                },
                { t: "h2", text: "Keep it live" },
                {
                    t: "list",
                    items: [
                        "Each widget has an **Auto-refresh** interval in seconds (0 = off) in its settings.",
                        "The ⟳ box in the board's toolbar refreshes the whole board every N seconds.",
                        "**Refresh all** re-runs every widget now; the ↻ on a widget re-runs just that one. Each widget shows when it last ran.",
                    ],
                },
                { t: "h2", text: "Report view" },
                {
                    t: "p",
                    text: "Click **Report view** for a clean, read-only board with no editing controls, ready to share on screen. **Edit** switches back.",
                },
                { t: "shot", id: "dash-05-report" },
                { t: "h2", text: "Your dashboards" },
                {
                    t: "p",
                    text: "**← All** returns to the list of dashboards, each with its widget count. **Open** reopens one exactly as you saved it; **Delete** removes it after a confirmation.",
                },
                { t: "shot", id: "dash-00-list" },
            ],
        },
        {
            slug: "visualize/pivot-aggregate",
            title: "Pivot and aggregate",
            lead: "Group and summarise a table without writing SQL, or cross-tab it into a pivot grid.",
            blocks: [
                { t: "h2", text: "Aggregation Builder" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open it",
                            body: "Click **Aggregation Builder** in the Tools view, or run **QuickDB: Aggregation Builder**.",
                        },
                        {
                            title: "Pick the connection and table",
                            body: "The panel lists **Group by**, **Aggregates** (COUNT by default), **Where (filters)**, **Having (on aggregates)**, **Order by** and **Limit**.",
                        },
                        {
                            title: "Add what you need",
                            body: "Click **+ Add** in each section, for example group by `status` and add `SUM(total)`.",
                        },
                        {
                            title: "Run",
                            body: "The SQL is shown as you build it. **Run** executes it; **Copy SQL** and **Open in Console** take it further.",
                            shot: "tools-aggregation",
                        },
                    ],
                },
                {
                    t: "note",
                    text: "On engines without SQL aggregates (MongoDB, Redis, Kafka, vector stores…) the builder analyses up to 20,000 rows read the engine's own way, and says so when a result came from a sample.",
                },
                { t: "h2", text: "Pivot Table" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open it",
                            body: "Click **Pivot Table** in the Tools view, or run **QuickDB: Pivot Table**.",
                        },
                        {
                            title: "Pick the connection and table, then Load",
                            body: "QuickDB loads the rows (5,000 by default; change the limit beside **Load**).",
                        },
                        {
                            title: "Choose the rows, columns and aggregate",
                            body: "For example rows = `country`, columns = `status`, aggregate = **Count**. The grid cross-tabs the data: one row per country, one column per status.",
                        },
                    ],
                },
            ],
        },
    ],
};
