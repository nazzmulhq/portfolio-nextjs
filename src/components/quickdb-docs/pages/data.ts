import type { DocSection } from "../types";

export const DATA: DocSection = {
    title: "Data",
    pages: [
        {
            slug: "data/table-viewer",
            title: "Browse a table",
            lead: "Click a table to open it in a fast, paged grid. Filter it with a WHERE-style expression, sort it, and switch between grid, transpose, text and tree views.",
            blocks: [
                {
                    t: "clip",
                    id: "tour-browse",
                    caption:
                        "Opening a table from the sidebar and filtering it.",
                },
                { t: "h2", text: "Open a table" },
                {
                    t: "p",
                    text: "Click a table (or view) in the sidebar, or right-click it and choose **View Data**. The tab opens at once and streams rows in; a 30-second cache makes reopening instant.",
                },
                {
                    t: "shot",
                    id: "table-01-viewer",
                    caption:
                        "The `orders` table. Foreign-key columns carry an **FK** badge; the header shows each column's type.",
                },
                { t: "h2", text: "The toolbar" },
                {
                    t: "table",
                    head: ["Control", "What it does"],
                    rows: [
                        ["Undo / Redo", "Step through your unsaved edits."],
                        [
                            "**Refresh** ([[F5]])",
                            "Reload the rows from the database.",
                        ],
                        [
                            "**Edit Table**",
                            "Open the [table designer](/quickdb/schema/designer).",
                        ],
                        [
                            "**Add** · **Paste** · **Clone** · **Delete** {{1}}",
                            "Change rows. See [Edit data](/quickdb/data/edit).",
                        ],
                        [
                            "**Save** · **Discard**",
                            "Apply or throw away pending changes.",
                        ],
                        [
                            "**Table · Transpose · Text · Tree** {{3}}",
                            "Switch the view (below).",
                        ],
                        [
                            "**CSV** · **JSON** {{4}}",
                            "Export the rows you are looking at.",
                        ],
                        ["**?**", "Keyboard shortcuts and mouse gestures."],
                    ],
                },
                { t: "h2", text: "Filter rows" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Type a condition in the WHERE bar",
                            body: "Write it as you would after `WHERE` {{2}}, for example `status = 'pending' AND total > 300`. Press [[Ctrl+Space]] for column and value suggestions.",
                        },
                        {
                            title: "Press Enter",
                            body: "The grid shows only matching rows, and the counter next to the bar shows how many matched out of the total (81 of 1,345 here).",
                            shot: "table-02-filter",
                        },
                        {
                            title: "Clear it",
                            body: "Click the **×** in the bar or press [[Esc]].",
                        },
                    ],
                },
                {
                    t: "list",
                    items: [
                        "Click a column's sort arrows to sort by it.",
                        "Right-click a cell for **Filter: column = value**, **Exclude: column ≠ value**, and **Sort Ascending / Descending**.",
                        "**Go to row** ([[Ctrl/Cmd+G]]) jumps to a row number.",
                        "**Rows per page** at the bottom: **Auto** fits the window, or pick 25 to 500. The default page size is the `quickdb.maxRowsPerPage` setting.",
                    ],
                },
                { t: "h3", text: "Column filters" },
                {
                    t: "p",
                    text: "Each column header has a filter button. It opens a small filter for that column: **Quick values** lists the most common values with their counts (click one to filter by it), or choose an **Operator** and a **Value**. The operators fit the column type: text has **Contains** and **Equals**, numbers have =, >, <, ≥, ≤ and **Between**, and dates have **Equals**, **Before**, **After**, **On or before**, **On or after** and **Between**. **Join** combines it with the other filters using AND or OR; **Apply** runs it and **Clear** removes it.",
                },
                {
                    t: "shot",
                    id: "table-15-column-filter",
                    caption:
                        "The `status` column filter: quick values with their counts, an operator and a value.",
                },
                { t: "h2", text: "Views" },
                { t: "h3", text: "Transpose" },
                {
                    t: "p",
                    text: "One record at a time, with each column on its own line. Handy for wide tables.",
                },
                { t: "shot", id: "table-09-transpose" },
                { t: "h3", text: "Text" },
                {
                    t: "p",
                    text: "The current page as plain text you can copy.",
                },
                { t: "shot", id: "table-10-text" },
                { t: "h3", text: "Tree" },
                {
                    t: "p",
                    text: "Each row as an expandable object, with every value's type. Useful for JSON columns and document databases.",
                },
                { t: "shot", id: "table-11-tree" },
                { t: "h3", text: "Single record" },
                {
                    t: "p",
                    text: "Right-click a row and choose **View as Single Record** ([[Ctrl/Cmd+Shift+Enter]]) to see one row as a form, every column with its type. The arrows step to the previous / next row (or the first / last), and you can edit values here too.",
                },
                { t: "shot", id: "table-12-record" },
                { t: "h2", text: "Selecting and copying" },
                {
                    t: "list",
                    items: [
                        "Drag across cells to select a range; the status bar shows its size, and [[Ctrl/Cmd+C]] copies it as tab-separated text that pastes straight into Excel or Sheets.",
                        "Tick rows, or [[Shift]]+click row numbers to select several. The filter bar then shows a quick summary of the selected rows: how many values, and the **Σ sum** and **x̄ average** of the numeric ones.",
                        "Right-click a cell for **Copy Cell**, **Copy Cell as JSON**, **Copy Row as JSON** and **Copy Row as CSV**. With rows selected, the same menu copies just those rows as CSV or JSON (**Export Selected**).",
                        "**Freeze / Unfreeze** (cell menu) pins a column so it stays in view while you scroll sideways.",
                    ],
                },
            ],
        },
        {
            slug: "data/edit",
            title: "Edit data",
            lead: "Change cells, add and delete rows right in the grid. Nothing is written until you Save, and you can see the exact SQL first.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-edit",
                    caption:
                        "Changing a cell in place, then saving the change.",
                },
                { t: "h2", text: "Change a cell" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Click the cell and type",
                            body: "Press [[Enter]] to keep the change. The cell is highlighted {{1}} and **Save** shows how many changes are pending {{2}}. Foreign-key, enum and boolean cells open a dropdown of valid values instead of a text box.",
                            shot: "table-03-edit",
                        },
                        {
                            title: "Add a row",
                            body: "Click **Add** {{2}} (or [[Ctrl/Cmd+N]]). An empty row appears on the last page; click each cell to fill it in. Leave auto-increment columns empty and the database fills them.",
                            shot: "table-04-new-row",
                        },
                        {
                            title: "Delete rows",
                            body: "Tick the rows (or select them) and click **Delete** ([[Del]]). They are struck through until you save.",
                        },
                        {
                            title: "Check the SQL",
                            body: "Right-click and choose **Preview SQL Changes** ([[Ctrl+P]] in the grid). Every pending change is listed as the exact statement Save will run {{2}}; deleted rows stay struck through in the grid {{1}}.",
                            shot: "table-06-preview-dml",
                        },
                        {
                            title: "Save, or discard",
                            body: "Click **Save** ([[Ctrl/Cmd+S]]) or **Execute** in the preview {{3}}. **Discard** throws every pending change away.",
                        },
                    ],
                },
                { t: "h2", text: "Cell menu and shortcuts" },
                {
                    t: "shot",
                    id: "table-05-cell-menu",
                    caption:
                        "Right-click any cell for filters, copy options, NULL / DEFAULT and row actions.",
                },
                {
                    t: "table",
                    head: ["Shortcut", "Action"],
                    rows: [
                        ["[[Ctrl/Cmd+Alt+N]]", "Set the cell to NULL"],
                        ["[[Ctrl/Cmd+Alt+D]]", "Set the cell to its DEFAULT"],
                        [
                            "[[Ctrl/Cmd+Alt+Z]]",
                            "Revert the cell to its original value",
                        ],
                        [
                            "[[Shift+Enter]]",
                            "Open the cell in the value editor (long text, JSON)",
                        ],
                        [
                            "[[Ctrl/Cmd+Shift+Enter]]",
                            "View the row as a single record",
                        ],
                        ["[[Ctrl/Cmd+N]]", "Add a row"],
                        ["[[Ctrl/Cmd+S]]", "Save changes"],
                        ["[[Ctrl/Cmd+G]]", "Go to row"],
                    ],
                },
                { t: "h2", text: "Long text and JSON: the value editor" },
                {
                    t: "p",
                    text: "Right-click a cell and choose **Open in Value Editor** ([[Shift+Enter]]) to edit a long value in a side panel. **Wrap** toggles soft wrapping, **{ }** formats or compacts JSON, and there are buttons to set the value to NULL or to the current time. **Confirm** ([[Ctrl+Enter]]) keeps the change as a pending edit; [[Esc]] cancels.",
                },
                { t: "shot", id: "table-13-value-editor" },
                { t: "h2", text: "Bulk changes" },
                {
                    t: "list",
                    items: [
                        "**Paste** adds rows from the clipboard: copy a block of cells from Excel, Sheets or a CSV file and they become pending inserts.",
                        "**Clone** duplicates the selected rows as new pending inserts.",
                        "Drag the small square at the corner of a selected cell to fill the cells below with the same value.",
                        "**Paste Playground** (in the cell menu) accepts CSV, TSV or a JSON array of objects and shows it as rows before they are added.",
                    ],
                },
                {
                    t: "note",
                    text: "Editing works the same on non-SQL engines (Redis keys, MongoDB and Firestore documents, Elasticsearch indexes, Cassandra rows, Neo4j nodes, CSV and Excel files…). QuickDB uses each engine's own write operations, and refuses an edit, with the reason, where the engine cannot do it safely.",
                },
            ],
        },
        {
            slug: "data/relationships",
            title: "Follow foreign keys",
            lead: "Jump from a foreign-key value to the row it points at, or list every row that points at the current one.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-relationships",
                    caption:
                        "From an order to its customer, then back to every order of that customer.",
                },
                { t: "h2", text: "Open the referenced row" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Hover a foreign-key cell",
                            body: "Cells in foreign-key columns have an **FK** badge. Hovering shows an arrow button {{1}}; its tooltip says where it goes (here, `customers` where `id = 105`).",
                            shot: "table-07-fk",
                        },
                        {
                            title: "Click the arrow",
                            body: "The referenced table opens filtered to that row.",
                            shot: "table-08-fk-opened",
                        },
                    ],
                },
                { t: "h2", text: "List the rows that reference this one" },
                {
                    t: "p",
                    text: "Hover a primary-key cell (such as a customer's `id`) and click the branch button. With one referencing table it opens straight away; with several it lists them (for example `orders.customer_id` and `reviews.customer_id`) so you can pick one.",
                },
                {
                    t: "note",
                    text: "Where a database has no declared foreign keys, QuickDB can infer likely relationships from column names (`customer_id` → `customers.id`). Inferred links are labelled **inferred**.",
                },
            ],
        },
        {
            slug: "data/compare",
            title: "Data Compare",
            lead: "Diff two tables row by row, by key columns: see what was added, removed and changed, cell by cell.",
            blocks: [
                {
                    t: "clip",
                    id: "tour-compare",
                    caption:
                        "Comparing a table in two databases and listing what differs.",
                },
                {
                    t: "p",
                    text: "The tables can be on the same connection or on different ones, for example production against staging. Here the `categories` table of the shop database is compared with its staging copy.",
                },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open Data Compare",
                            body: "Click **Compare & Move Data → Data Compare** in the Tools view, or run **QuickDB: Compare Data**.",
                        },
                        {
                            title: "Pick the source and target tables",
                            body: "Each side has the same four pickers: **Connection**, **Database** (on servers with several), **Schema** and **Table**. Fill the **Source (left)** card {{1}} and the **Target (right)** card {{2}}. Here `products` in the PostgreSQL `shop` database is compared with its copy in `shop_staging`. Pick the **Key columns** {{3}} (usually the primary key) and click **Compare** {{4}}. Changed cells show the old value struck through above the new one.",
                            shot: "t-datacompare",
                        },
                        {
                            title: "Pick the key columns",
                            body: "Rows are matched on these, usually the primary key. Set **Row limit / side** for very large tables, then click **Compare** {{1}}.",
                            shot: "compare-04-data-pick",
                        },
                        {
                            title: "Read the result",
                            body: "Counters show how many rows were added, removed and modified. Each row is marked **Removed** (only in the source), **Added** (only in the target) or **Modified**; changed cells show the old value struck through above the new one. **Only differences** hides identical rows, and the filter beside it shows **All**, **Added only**, **Removed only** or **Modified only**.",
                            shot: "compare-05-data-result",
                        },
                    ],
                },
                {
                    t: "tip",
                    text: "To compare structure instead of rows (columns, indexes, keys), use [Schema Compare](/quickdb/schema/compare).",
                },
            ],
        },
        {
            slug: "data/seed",
            title: "Seed Data",
            lead: "Fill a table with realistic sample rows: names, emails, cities and dates that fit each column.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-seed",
                    caption:
                        "Sample rows for the customers table, as INSERT statements.",
                },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open Seed Data",
                            body: "Click **Compare & Move Data → Seed Data** in the Tools view, or run **QuickDB: Generate Seed Data**.",
                        },
                        {
                            title: "Pick the table and how many rows",
                            body: "At the top right choose the **Connection** {{1}}, **Database** {{2}}, **Schema** {{3}} and **Table** {{4}}, and set **Rows** {{5}} (20 by default, up to 5,000). The **Columns** list shows every column with its type and generator, and the INSERT statements appear on the right straight away.",
                            shot: "t-seed",
                        },
                        {
                            title: "Adjust the generators",
                            body: "Each column starts on **Auto**, which picks a generator from the column's name and type (an `email` column gets email addresses, a `city` column gets cities, dates get dates). Change any of them:",
                            list: [
                                "**Sequence (1, 2, 3…)**, **Random int**, **Random decimal**, **Boolean**",
                                "**Date**, **Datetime**, **UUID**",
                                "**First name**, **Full name**, **Email**, **Word**, **Sentence**",
                                "**NULL**, or **Skip column** to leave it out of the INSERT",
                            ],
                        },
                        {
                            title: "Use the statements",
                            body: "Seed Data only writes SQL; nothing runs yet. **Copy** the statements, or click **Open in Console** to review and run them in a [Query Console](/quickdb/query/console). Auto-increment primary keys are skipped so the database fills them.",
                            shot: "gen-seed",
                        },
                    ],
                },
                {
                    t: "note",
                    text: "On Redis, Elasticsearch, Kafka and RabbitMQ, Seed Data inserts the generated rows directly through the engine's API, after a confirmation.",
                },
            ],
        },
    ],
};
