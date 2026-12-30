"use client";

import { useEffect, useState } from "react";
import { socket } from "@lib/socket";
import type { ActiveRoom } from "@shared-types/game";
import type { RoomSettingsChange } from "@shared-types/roomState";
import { useLocalRoomName } from "./useLocalPreference";

// The header stays visible even when the monitor display is switched off.
export function useRoomTitle(room: ActiveRoom | null) {
    const [localName] = useLocalRoomName("000000");
    const [remoteName, setRemoteName] = useState<{ code: string; name: string } | null>(null);
    const code = room?.kind === "remote" ? room.code : "";
    const online = room?.kind === "remote" && room.connection === "online";

    useEffect(() => {
        if (!code || !online) return;
        let active = true;
        const apply = (change: RoomSettingsChange) => {
            if (active && change.code === code && typeof change.settings.name === "string") {
                setRemoteName({ code, name: change.settings.name });
            }
        };
        socket.on("room:settings", apply);
        socket.emit("room:state", code, (snapshot) => {
            if (active && snapshot) apply({ code, settings: snapshot.settings });
        });
        return () => { active = false; socket.off("room:settings", apply); };
    }, [code, online]);

    if (room?.kind === "test") return localName;
    return code && remoteName?.code === code ? remoteName.name : "";
}
