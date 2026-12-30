import { createServer } from "node:http";
import { Server } from "socket.io";
import type { ClientToServerEvents, ServerToClientEvents } from "../src/types/socket";
import { isRollRecord } from "../src/features/dice/dice";
import { assignCharacter, enterRoom, freeRoomCodes, getRoom, isRoomAvailable, leaveRoom, loadRooms, saveRooms, scheduleRoomSave } from "./roomStore";

const port = Number(process.env.SOCKET_PORT ?? 3003);
const origins = process.env.CLIENT_ORIGIN?.split(",").map((item) => item.trim()).filter(Boolean) ?? ["http://localhost:3000"];
const httpServer = createServer((request, response) => {
    response.writeHead(request.url === "/health" ? 200 : 404, { "content-type": "application/json; charset=utf-8" });
    response.end(JSON.stringify(request.url === "/health" ? { service: "nice-dice-socket", status: "ok" } : { error: "Not found" }));
});
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: { origin: origins, methods: ["GET", "POST"] },
    maxHttpBufferSize: 4_000_000,
});

io.on("connection", (socket) => {
    let currentRoom: string | undefined;
    let currentPlayer: string | undefined;
    const leave = () => {
        if (!currentRoom) return;
        leaveRoom(currentRoom, socket.id);
        void socket.leave(currentRoom);
        currentRoom = undefined;
        currentPlayer = undefined;
    };
    socket.emit("server:ready", { connectionId: socket.id, message: "Соединение установлено." });

    socket.on("room:available", (acknowledge) => acknowledge(freeRoomCodes()));
    socket.on("room:join", async (payload, acknowledge) => {
        const { code, playerId, role, onlyIfFree, password } = payload;
        if (!/^\d{6}$/.test(code) || !playerId) {
            acknowledge({ ok: false, code: "INVALID_CODE", message: "Некорректные данные комнаты." });
            return;
        }
        if (code === "000000") {
            acknowledge({ ok: false, code: "LOCAL_ROOM", message: "Тестовая комната работает локально." });
            return;
        }
        const existingRoom = getRoom(code);
        if (existingRoom?.settings.password) {
            // A failed attempt also ends the previous room session on this socket.
            if (currentRoom) leave();
            if (typeof password !== "string") {
                acknowledge({ ok: false, code: "PASSWORD_REQUIRED", message: "Введите пароль комнаты." });
                return;
            }
            if (password !== existingRoom.settings.password) {
                acknowledge({ ok: false, code: "WRONG_PASSWORD", message: "Неверный пароль комнаты." });
                return;
            }
        }
        if (currentRoom !== code && onlyIfFree && !isRoomAvailable(code)) {
            acknowledge({ ok: false, code: "ROOM_BUSY", message: "Комната уже занята." });
            return;
        }
        if (currentRoom !== code) leave();
        currentRoom = code;
        currentPlayer = playerId;
        const room = enterRoom(code, socket.id, playerId, role);
        await socket.join(code);
        acknowledge({ ok: true, code, message: "Подключение к комнате выполнено." });
        const card = room.cards.find((item) => item.id === "character:" + playerId);
        if (card) socket.to(code).emit("room:card", { code, id: card.id, card });
        socket.to(code).emit("room:sheet", { code, playerId, sheet: room.players[playerId].sheet });
        socket.to(code).emit("room:player", { code, playerId, role: room.players[playerId].role, characterId: room.players[playerId].characterId });
    });
    socket.on("room:state", (code, acknowledge) => {
        const room = currentRoom === code ? getRoom(code) : undefined;
        if (!room) { acknowledge(null); return; }
        acknowledge({ ...room, settings: { name: room.settings.name } });
    });
    socket.on("room:card", (change) => {
        if (currentRoom !== change.code) return;
        const room = getRoom(change.code);
        if (!room) return;
        const index = room.cards.findIndex((card) => card.id === change.id);
        if (!change.card) room.cards = room.cards.filter((card) => card.id !== change.id);
        else if (index < 0) room.cards.push(change.card);
        else room.cards[index] = change.card;
        scheduleRoomSave();
        socket.to(change.code).emit("room:card", change);
    });
    socket.on("room:sheet", (change) => {
        if (currentRoom !== change.code || currentPlayer !== change.playerId) return;
        const player = getRoom(change.code)?.players[change.playerId];
        if (!player) return;
        player.sheet = change.sheet;
        scheduleRoomSave();
        socket.to(change.code).emit("room:sheet", change);
    });
    socket.on("room:drag", (position) => {
        if (currentRoom === position.code) socket.volatile.to(position.code).emit("room:drag", position);
    });
    socket.on("room:settings", (change) => {
        const room = getRoom(change.code);
        const player = currentPlayer ? room?.players[currentPlayer] : undefined;
        if (currentRoom !== change.code || !room || player?.role !== "gm") return;
        if (typeof change.settings?.name === "string") room.settings.name = change.settings.name.trim().slice(0, 60);
        if (typeof change.settings?.password === "string") {
            const password = change.settings.password.trim();
            if (password !== "" && !/^\d{4}$/.test(password)) return;
            room.settings.password = password;
        }
        scheduleRoomSave();
        io.to(change.code).emit("room:settings", { code: change.code, settings: { name: room.settings.name } });
    });
    socket.on("room:player", (change) => {
        if (currentRoom !== change.code || currentPlayer !== change.playerId) return;
        const player = getRoom(change.code)?.players[change.playerId];
        if (!player) return;
        player.role = change.role;
        const room = getRoom(change.code);
        const card = room && assignCharacter(room, player);
        scheduleRoomSave();
        if (card) io.to(change.code).emit("room:card", { code: change.code, id: card.id, card });
        io.to(change.code).emit("room:player", { ...change, characterId: player.characterId });
    });
    socket.on("room:roll", (roll, acknowledge) => {
        const room = getRoom(roll.roomCode);
        if (!isRollRecord(roll) || currentRoom !== roll.roomCode || !room) {
            acknowledge({ accepted: false, code: "NOT_JOINED", message: "Сначала подключитесь к комнате." });
            return;
        }
        if (!room.rolls.some((item) => item.id === roll.id)) {
            room.rolls = [roll, ...room.rolls].slice(0, 1000);
            scheduleRoomSave();
            socket.to(roll.roomCode).emit("room:roll", roll);
        }
        acknowledge({ accepted: true, code: "ACCEPTED", message: "Бросок принят." });
    });
    socket.on("disconnect", leave);
});

async function start() {
    await loadRooms();
    httpServer.listen(port, () => console.info(`[socket] listening on http://localhost:${port}`));
}
void start().catch((error) => { console.error(error); process.exitCode = 1; });
process.on("SIGINT", () => { io.close(() => { void saveRooms().finally(() => process.exit(0)); }); });
