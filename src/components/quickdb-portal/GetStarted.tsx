import Link from "next/link";
import { LINKS } from "@src/components/quickdb-docs/product";
import { Icon } from "@src/components/quickdb-portal/icons";
import { PROFILE_PAGE } from "@src/lib/qdb/portalPaths";

/**
 * Plan & billing's setup steps: install the extension, sign in from it, add a
 * connection. Shown after onboarding (`?ok=welcome`) and whenever no device
 * has signed in yet, so a member who skipped it still sees what to do next.
 * The first two steps turn into checks once a device signs in; the page reads
 * that on every load, so it needs no script.
 */
export default function GetStarted({
    welcome,
    firstName,
    planName,
    deviceNames,
}: {
    /** Just finished onboarding: greet instead of nudging. */
    welcome: boolean;
    firstName: string;
    /** The plan the member is on, or null when there is none yet. */
    planName: string | null;
    /** Active signed-in devices, newest first. */
    deviceNames: string[];
}) {
    const signedIn = deviceNames.length > 0;
    const title = welcome ? `You're all set${firstName ? `, ${firstName}` : ""}` : "Finish setting up QuickDB";
    const lede = signedIn
        ? `QuickDB is signed in on ${deviceNames[0]}${deviceNames.length > 1 ? ` and ${deviceNames.length - 1} more` : ""}. Add a connection to start.`
        : `Your account is ready${planName ? ` on ${planName}` : ""}. Install the extension and sign in with this account, and your plan's tools open in your editor.`;

    return (
        <section className="qdb-card qdb-start" aria-labelledby="start-heading">
            <div className="qdb-start-head">
                <h2 className="qdb-h2" id="start-heading">
                    {title}
                </h2>
                <p className="qdb-small qdb-muted">{lede}</p>
            </div>
            <ol className="qdb-start-steps">
                <li className={signedIn ? "qdb-start-done" : undefined}>
                    <span className="qdb-start-mark" aria-hidden="true">
                        {signedIn ? <Icon name="check" /> : "1"}
                    </span>
                    <div className="qdb-start-body">
                        <h3 className="qdb-h3">Install the extension</h3>
                        <p>For VS Code, plus Cursor, Windsurf and VSCodium through Open VSX.</p>
                        {/* `vscode:` opens the extension's page inside VS Code. */}
                        <a href={LINKS.vscodeInstall} className="qdb-btn qdb-btn-sm qdb-btn-primary qdb-start-install">
                            <Icon name="download" />
                            Install in VS Code
                        </a>
                        <span className="qdb-start-also">
                            Or get it from the{" "}
                            <a href={LINKS.marketplace} className="qdb-link" target="_blank" rel="noopener noreferrer">
                                Marketplace
                            </a>{" "}
                            or{" "}
                            <a href={LINKS.openVsx} className="qdb-link" target="_blank" rel="noopener noreferrer">
                                Open VSX
                            </a>
                            .
                        </span>
                    </div>
                </li>
                <li className={signedIn ? "qdb-start-done" : undefined}>
                    <span className="qdb-start-mark" aria-hidden="true">
                        {signedIn ? <Icon name="check" /> : "2"}
                    </span>
                    <div className="qdb-start-body">
                        <h3 className="qdb-h3">Sign in from the extension</h3>
                        <p>Click the QuickDB icon in the Activity Bar and sign in. Your browser opens this site to confirm.</p>
                        {signedIn ? (
                            <Link href={`${PROFILE_PAGE}#devices`} className="qdb-start-status qdb-start-ok">
                                Signed in on {deviceNames.length} {deviceNames.length === 1 ? "device" : "devices"}
                            </Link>
                        ) : (
                            <span className="qdb-start-status qdb-start-wait">Waiting for your first sign-in</span>
                        )}
                    </div>
                </li>
                <li>
                    <span className="qdb-start-mark" aria-hidden="true">
                        3
                    </span>
                    <div className="qdb-start-body">
                        <h3 className="qdb-h3">Add a database</h3>
                        <p>
                            Add a connection in the QuickDB sidebar. Tools on your plan open right away; anything else
                            shows a lock.
                        </p>
                    </div>
                </li>
            </ol>
        </section>
    );
}
