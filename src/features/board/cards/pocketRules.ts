import type { BoardCard, PlayerRole } from "./cardTypes";

export function canPocketCard(card: BoardCard, role: PlayerRole, ownerId: string): boolean {
    return role === "gm" || (card.kind === "note" && card.ownerId === ownerId);
}

// Pocket containers may themselves be stored. Reject cycles at every nesting depth.
export function validPocketId(card: BoardCard, pocketId: string | undefined, cards: BoardCard[], role: PlayerRole, ownerId: string): string | undefined {
    if (!pocketId || !canPocketCard(card, role, ownerId)) return undefined;
    let target: BoardCard | undefined = cards.find((item) => item.id === pocketId);
    if (!target || (target.kind !== "master" && target.kind !== "character")) return undefined;
    const visited = new Set<string>();
    while (target) {
        if (target.id === card.id || visited.has(target.id)) return undefined;
        visited.add(target.id);
        const parentId: string | undefined = target.pocketedBy;
        target = parentId ? cards.find((item) => item.id === parentId) : undefined;
    }
    return pocketId;
}
