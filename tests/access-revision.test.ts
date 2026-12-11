import assert from "node:assert/strict";
import net from "node:net";
import { after, before, describe, it } from "node:test";

// A minimal in-process Redis (GET / SET / DEL) so the access revision can be
// checked without a real store. The MySQL fallback points nowhere, so a Redis
// outage really is "the store is down". Each test file runs in its own
// process, so these environment changes stay here.
const store = new Map<string, string>();

function reply(args: string[]): string {
    const [cmd, key, value] = args;
    switch (cmd?.toUpperCase()) {
        case "GET": {
            const v = store.get(key);
            return v === undefined ? "$-1\r\n" : `$${Buffer.byteLength(v)}\r\n${v}\r\n`;
        }
        case "SET":
            store.set(key, value);
            return "+OK\r\n";
        case "DEL":
            return `:${store.delete(key) ? 1 : 0}\r\n`;
        default:
            return `-ERR unknown command\r\n`;
    }
}

/** Parses complete RESP arrays of bulk strings off the front of `buf`. */
function parseCommands(buf: string): { commands: string[][]; rest: string } {
    const commands: string[][] = [];
    let pos = 0;
    for (;;) {
        const start = pos;
        const header = buf.indexOf("\r\n", pos);
        if (header < 0 || buf[pos] !== "*") return { commands, rest: buf.slice(start) };
        const count = Number(buf.slice(pos + 1, header));
        pos = header + 2;
        const args: string[] = [];
        for (let i = 0; i < count; i++) {
            const lenEnd = buf.indexOf("\r\n", pos);
            if (lenEnd < 0) return { commands, rest: buf.slice(start) };
            const len = Number(buf.slice(pos + 1, lenEnd));
            if (buf.length < lenEnd + 2 + len + 2) return { commands, rest: buf.slice(start) };
            args.push(buf.slice(lenEnd + 2, lenEnd + 2 + len));
            pos = lenEnd + 2 + len + 2;
        }
        commands.push(args);
    }
}

const server = net.createServer(socket => {
    let pending = "";
    socket.on("data", chunk => {
        const { commands, rest } = parseCommands(pending + chunk.toString("utf8"));
        pending = rest;
        for (const args of commands) socket.write(reply(args));
    });
    socket.on("error", () => undefined);
});

let revisionModule: typeof import("../src/lib/qdb/services/accessRevision");

before(async () => {
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as net.AddressInfo;
    process.env.QUICKDB_REDIS_URL = `redis://127.0.0.1:${port}`;
    process.env.QUICKDB_DATABASE_URL = "mysql://nobody@127.0.0.1:1/none";
    revisionModule = await import("../src/lib/qdb/services/accessRevision");
});

after(() => {
    server.close();
});

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

describe("access revision", () => {
    it("is empty until something bumps it, then moves on every bump", async () => {
        const { bumpAccessRevision, getAccessRevision } = revisionModule;
        assert.equal(await getAccessRevision(), "");

        await bumpAccessRevision();
        const first = await getAccessRevision();
        assert.notEqual(first, "");
        assert.equal(store.get("access_revision"), first);

        await bumpAccessRevision();
        const second = await getAccessRevision();
        assert.notEqual(second, first);
        assert.equal(store.get("access_revision"), second);
    });

    it("sees another instance's bump once its one-second memo lapses", async () => {
        const { getAccessRevision } = revisionModule;
        const mine = await getAccessRevision();
        store.set("access_revision", "from-another-instance");
        assert.equal(await getAccessRevision(), mine, "a burst shares one read");
        await wait(1_100);
        assert.equal(await getAccessRevision(), "from-another-instance");
    });

    it("is published in /access/policy, with plans shown when the policy can't be read", async () => {
        const { getAccessRevision } = revisionModule;
        const { getAccessPolicy } = await import("../src/lib/qdb/services/accessPolicyService");
        const body = await getAccessPolicy();
        assert.equal(body.platform.access_revision, await getAccessRevision());
        assert.equal(body.platform.plans_visible, true);
    });

    it("keeps the last value while the store is down, and a bump never throws", async () => {
        const { bumpAccessRevision, getAccessRevision } = revisionModule;
        const last = await getAccessRevision();
        await new Promise<void>(resolve => server.close(() => resolve()));
        // close() waits for open sockets; the client opens one per command, so none linger.
        await wait(1_100);
        assert.equal(await getAccessRevision(), last);
        await assert.doesNotReject(bumpAccessRevision());
        assert.equal(await getAccessRevision(), last);
    });
});
