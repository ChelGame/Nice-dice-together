import { io, type Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents } from "../types/socket";

const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL ?? "http://localhost:3003";

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(socketUrl, {
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 700,
    reconnectionDelayMax: 5000,
});
