export default function Loading() {
    return (
        <div className="qdb-stack" aria-busy="true" aria-live="polite">
            <span className="qdb-sr-only">Loading</span>
            <div className="qdb-skel qdb-skel-title" />
            <div className="qdb-skel qdb-skel-line" />
            <div className="qdb-skel qdb-skel-block" />
            <div className="qdb-skel qdb-skel-tall" />
        </div>
    );
}
