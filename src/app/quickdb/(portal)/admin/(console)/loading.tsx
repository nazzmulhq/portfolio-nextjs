export default function Loading() {
    return (
        <div className="qdb-admin-loading" aria-busy="true" aria-live="polite">
            <span className="qdb-sr-only">Loading admin page</span>
            <div className="qdb-admin-loading-head">
                <div>
                    <span className="qdb-skel qdb-skel-eyebrow" />
                    <span className="qdb-skel qdb-skel-title" />
                    <span className="qdb-skel qdb-skel-line" />
                </div>
                <span className="qdb-skel qdb-skel-button" />
            </div>
            <div className="qdb-admin-loading-grid" aria-hidden="true">
                <span className="qdb-skel qdb-admin-loading-stat" />
                <span className="qdb-skel qdb-admin-loading-stat" />
                <span className="qdb-skel qdb-admin-loading-stat" />
                <span className="qdb-skel qdb-admin-loading-stat" />
            </div>
            <span className="qdb-skel qdb-admin-loading-table" aria-hidden="true" />
        </div>
    );
}
