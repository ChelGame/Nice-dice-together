import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { io } from "socket.io-client";

// Run with `node server/roomSync.test.mjs`. The server uses an isolated temporary file.
const directory = await mkdtemp(join(tmpdir(), "nice-dice-rooms-"));
const file = join(directory, "rooms.json");
const port = 35000 + Math.floor(Math.random() * 10000);
const server = spawn(process.execPath, ["--import", "tsx", "server/index.ts"], {
    env: { ...process.env, SOCKET_PORT: String(port), ROOM_DATA_FILE: file },
    stdio: ["ignore", "pipe", "pipe"],
});
const clients = [];
const waitFor = (socket, event) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out: ${event}`)), 5000);
    socket.once(event, (value) => { clearTimeout(timer); resolve(value); });
});
const request = (socket, event, ...args) => new Promise((resolve) => socket.emit(event, ...args, resolve));
try {
    await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Server startup timed out")), 10000);
        server.stdout.on("data", (data) => { if (String(data).includes("listening")) { clearTimeout(timer); resolve(); } });
        server.once("error", reject);
        server.once("exit", (code) => { if (code) reject(new Error(`Server exited ${code}`)); });
    });
    for (let i = 0; i < 2; i++) {
        const client = io(`http://localhost:${port}`, { autoConnect: false, reconnection: false });
        clients.push(client);
        const connected = waitFor(client, "connect");
        client.connect();
        await connected;
    }
    const [a, b] = clients;
    const code = "987654";
    await request(a, "room:join", { code: "987653", playerId: "gm", role: "gm" });
    const masterRoom = await request(a, "room:state", "987653");
    assert.equal(masterRoom.cards.length, 0, "The master has no assigned character");
    assert.equal(masterRoom.players.gm.characterId, undefined);
    const nameChanged = waitFor(a, "room:settings");
    a.emit("room:settings", { code: "987653", settings: { name: "Вечерняя игра" } });
    assert.equal((await nameChanged).settings.name, "Вечерняя игра");
    assert.equal((await request(a, "room:state", "987653")).settings.name, "Вечерняя игра");
    const passwordChanged = waitFor(a, "room:settings");
    a.emit("room:settings", { code: "987653", settings: { password: "1234" } });
    assert.equal((await passwordChanged).settings.name, "Вечерняя игра");
    assert.equal((await request(a, "room:state", "987653")).settings.password, undefined, "Room state must not expose the password");
    assert.equal((await request(b, "room:join", { code: "987653", playerId: "guest", role: "player" })).code, "PASSWORD_REQUIRED");
    assert.equal((await request(b, "room:join", { code: "987653", playerId: "guest", role: "player", password: "0000" })).code, "WRONG_PASSWORD");
    assert.equal((await request(b, "room:join", { code: "987653", playerId: "guest", role: "player", password: "1234" })).ok, true);
    const candidates = await request(a, "room:available");
    assert(candidates.length > 0);
    assert(candidates.every((candidate) => /^\d{6}$/.test(candidate) && candidate !== "000000"));
    const randomJoin = await request(a, "room:join", { code: candidates[0], playerId: "random", role: "gm", onlyIfFree: true });
    assert.equal(randomJoin.ok, true, "A sampled room may not exist yet");
    const busy = await request(b, "room:join", { code: candidates[0], playerId: "other", role: "gm", onlyIfFree: true });
    assert.equal(busy.code, "ROOM_BUSY");
    for (const [index, client] of clients.entries()) {
        const joinedSheet = index === 1 ? waitFor(a, "room:sheet") : null;
        const result = await request(client, "room:join", { code, playerId: `p${index}`, sheet: { name: `Player ${index}` }, role: "player" });
        assert.equal(result.ok, true);
        if (joinedSheet) assert.equal((await joinedSheet).playerId, "p1");
    }
    const joined = await request(a, "room:state", code);
    assert.equal(joined.cards.filter((card) => card.kind === "character").length, 2);
    assert.equal(joined.players.p0.characterId, "character:p0");
    assert.equal(joined.players.p1.characterId, "character:p1");
    assert.notEqual(joined.players.p0.sheet.name, "Player 0", "Joining must not import a local sheet");
    const free = await request(a, "room:available");
    assert(!free.includes(code) && !free.includes("000000"));
    const card = { id: "note-1", kind: "note", title: "Note", body: "Text", ownerId: "p0", ownerLabel: "Player", x: 10, y: 20 };
    const received = waitFor(b, "room:card");
    a.emit("room:card", { code, id: card.id, card });
    assert.deepEqual((await received).card, card);
    const drag = waitFor(b, "room:drag");
    a.emit("room:drag", { code, id: card.id, x: 30, y: 40 });
    assert.equal((await drag).x, 30);
    const sheet = waitFor(b, "room:sheet");
    a.emit("room:sheet", { code, playerId: "p0", sheet: { name: "Updated" } });
    assert.equal((await sheet).sheet.name, "Updated");
    const snapshot = await request(b, "room:state", code);
    assert.equal(snapshot.players.p0.sheet.name, "Updated");
    assert(snapshot.cards.some((item) => item.id === card.id));
    for (const client of clients) client.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 700));
    const saved = JSON.parse(await readFile(file, "utf8"));
    assert.equal(saved["987653"].settings.name, "Вечерняя игра");
    assert.equal(saved[code].players.p0.sheet.name, "Updated");
    assert(saved[code].cards.some((item) => item.id === card.id));
    console.log("Room synchronization and persistence passed.");
} finally {
    for (const client of clients) client.disconnect();
    server.kill();
    await new Promise((resolve) => !server.pid || server.exitCode !== null || server.signalCode !== null ? resolve() : server.once("exit", resolve));
    await rm(directory, { recursive: true, force: true });
}
