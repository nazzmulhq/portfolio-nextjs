import Link from "next/link";
import Codicon from "./Codicon";
import { docHref } from "./nav";
import PlansLink from "./PlansLink";
import { LINKS } from "./product";

/**
 * The guide home's install panel: buttons that open QuickDB's page straight in
 * VS Code or Cursor, both extension stores, the terminal command and (while
 * plans are on sale) the plans page. Windsurf and VSCodium get the Open VSX
 * page rather than a deep link, because their `<scheme>:extension/` handling
 * isn't documented.
 */
export default function InstallPanel() {
    return (
        <section className="qd-install" aria-labelledby="install-heading">
            <div className="qd-install-main">
                <h2 className="qd-install-title" id="install-heading">
                    Install QuickDB
                </h2>
                <p className="qd-install-text">
                    Free to install. Each button opens QuickDB&apos;s page in your editor; click Install there and
                    QuickDB appears in the Activity Bar.
                </p>
                <div className="qd-install-open">
                    <a href={LINKS.vscodeInstall} className="qd-install-btn qd-install-btn-main">
                        <Codicon name="extensions" />
                        Open in VS Code
                    </a>
                    <a href={LINKS.cursorInstall} className="qd-install-btn">
                        <Codicon name="extensions" />
                        Open in Cursor
                    </a>
                </div>
                <p className="qd-install-cli">
                    <Codicon name="terminal" />
                    <span>
                        Or from a terminal: <code>{LINKS.cliInstall}</code>
                    </span>
                </p>
            </div>

            <ul className="qd-install-stores" aria-label="Extension stores">
                <li>
                    <a href={LINKS.marketplace} target="_blank" rel="noopener noreferrer">
                        <strong>Visual Studio Marketplace</strong>
                        <span>For VS Code on Windows, macOS and Linux.</span>
                        <span className="qd-install-host">marketplace.visualstudio.com</span>
                    </a>
                </li>
                <li>
                    <a href={LINKS.openVsx} target="_blank" rel="noopener noreferrer">
                        <strong>Open VSX Registry</strong>
                        <span>For Cursor, Windsurf, VSCodium and other editors built on VS Code.</span>
                        <span className="qd-install-host">open-vsx.org</span>
                    </a>
                </li>
            </ul>

            <div className="qd-install-foot">
                <PlansLink variant="install" />
                <Link href={docHref("get-started/install")} className="qd-install-guide">
                    Step-by-step install guide
                </Link>
            </div>
        </section>
    );
}
