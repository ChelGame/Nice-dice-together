export type DiceSelection = {
    key: string;
    notation: string;
    sides: number;
    quantity: number;
};

export type RolledDie = {
    notation: string;
    sides: number;
    result: number;
};

export type GameActor = { name: string; characterId?: string };

export type RollRecord = {
    id: string;
    roomCode: string;
    dice?: RolledDie[];
    /** Fields below keep previously saved single-type rolls readable. */
    sides?: number;
    quantity?: number;
    results?: number[];
    sum: number;
    createdAt: number;
    actor?: GameActor;
};

export type ActiveRoom =
    | { kind: "test"; code: "000000" }
    | { kind: "remote"; code: string; connection: "online" | "offline" };

export type RoomSession =
    | { kind: "none" }
    | { kind: "connecting"; code: string }
    | { kind: "password-required"; code: string }
    | { kind: "no-signal"; code?: string; reason: "not-found" | "unavailable" }
    | { kind: "test"; code: "000000" }
    | { kind: "remote"; code: string; connection: "online" | "offline" };
