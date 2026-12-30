import type { GameActor } from "../../../types/game";

export type PlayerRole = "player" | "gm";

export const CHARACTER_POCKET_ID = "main-character";

export type BoardCardPosition = { x: number; y: number; pocketedBy?: string; lastActor?: GameActor };

export type NoteBoardCard = BoardCardPosition & {
    id: string;
    kind: "note";
    title: string;
    body: string;
    ownerId: string;
    ownerLabel: string;
    authorCharacterId?: string;
};

export type MobBoardCard = BoardCardPosition & {
    id: string;
    kind: "mob";
    templateId: string;
};

export type MasterBoardCard = BoardCardPosition & {
    id: string;
    kind: "master";
    title: string;
    notes: string;
    materials: string;
};

// The character sheet lives in its own store. This record only tracks its board location.
export type CharacterBoardCard = BoardCardPosition & {
    id: string;
    kind: "character";
    playerId?: string;
};

export type BoardCard = NoteBoardCard | MobBoardCard | MasterBoardCard | CharacterBoardCard;
