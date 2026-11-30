import crypto from "node:crypto";
import http from "node:http";

export interface CallbackResult {
    code: string;
    state: string;
}

function timingSafeCompare(a: string, b: string): boolean {
    const bufA = Buffer.from(a, "utf8");
    const bufB = Buffer.from(b, "utf8");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

const SUCCESS_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline';" />
    <title>Authentication Successful</title>
    <style>
      body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; background:#05060a; color:#e6ecf5; display:grid; place-items:center; min-height:100vh; padding:24px; }
      .card { max-width:440px; background:#0b0e16; border:1px solid rgba(230,236,245,0.12); border-radius:16px; padding:28px; text-align:center; }
      h2 { margin:0 0 10px; color:#3fdd9f; }
      p { margin:0 0 20px; color:#8a97ad; font-size:14px; line-height:1.5; }
      a { display:inline-block; background:#3fdd9f; color:#03130d; font-weight:700; padding:10px 18px; border-radius:8px; text-decoration:none; }
    </style>
  </head>
  <body>
    <main class="card">
      <h2>Authentication Successful</h2>
      <p>You are now signed in and your account is ready. You can close this tab and return to VS Code.</p>
      <a href="vscode://quickdb.quickdb/auth-complete">Return to VS Code</a>
    </main>
    <script>
      try { window.close(); } catch (e) {}
    </script>
  </body>
</html>`;

export interface LoopbackCallbackServer {
    redirectUri: string;
    waitForCallback: () => Promise<CallbackResult>;
    close: () => void;
}

export async function startLoopbackCallbackServer(
    expectedState: string,
    timeoutMs = 30 * 60 * 1000,
): Promise<LoopbackCallbackServer> {
    let resolveFn!: (res: CallbackResult) => void;
    let rejectFn!: (err: Error) => void;
    let settled = false;

    const resultPromise = new Promise<CallbackResult>((resolve, reject) => {
        resolveFn = resolve;
        rejectFn = reject;
    });

    const server = http.createServer((req, res) => {
        const url = new URL(req.url || "/", "http://127.0.0.1");
        if (url.pathname !== "/callback") {
            res.writeHead(404, { "Content-Type": "text/plain" });
            res.end("Not Found");
            return;
        }

        const code = url.searchParams.get("code") || "";
        const state = url.searchParams.get("state") || "";

        if (!code || !state || !timingSafeCompare(state, expectedState)) {
            res.writeHead(400, { "Content-Type": "text/plain" });
            res.end("Invalid state or missing authorization code.");
            return;
        }

        res.writeHead(200, {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
        });
        res.end(SUCCESS_HTML);

        if (!settled) {
            settled = true;
            resolveFn({ code, state });
        }
    });

    await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => resolve());
    });

    const addr = server.address();
    if (!addr || typeof addr === "string") {
        server.close();
        throw new Error("Failed to bind 127.0.0.1 ephemeral port.");
    }

    const redirectUri = `http://127.0.0.1:${addr.port}/callback`;
    const timer = setTimeout(() => {
        if (!settled) {
            settled = true;
            server.close();
            rejectFn(new Error("VS Code login timed out after 30 minutes."));
        }
    }, timeoutMs);

    const close = () => {
        clearTimeout(timer);
        server.close();
    };

    return {
        redirectUri,
        waitForCallback: async () => {
            try {
                return await resultPromise;
            } finally {
                close();
            }
        },
        close,
    };
}
