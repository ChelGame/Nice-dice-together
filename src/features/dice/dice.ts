import type { DiceSelection, GameActor, RollRecord, RolledDie } from "@shared-types/game";

export const STANDARD_DICE = [2, 4, 6, 8, 10, 12, 20, 100] as const;
export const MAX_DICE_QUANTITY = 100;
export const MAX_POOL_DICE = 100;
export const MAX_DIE_SIDES = 1_000_000;

export function rollValues(sides: number, quantity: number) {
    return Array.from({ length: quantity }, () => Math.floor(Math.random() * sides) + 1);
}

export function createRollRecord(roomCode: string, selection: DiceSelection[], actor?: GameActor): RollRecord {
    const dice: RolledDie[] = selection.flatMap(({ notation, sides, quantity }) =>
        rollValues(sides, quantity).map((result) => ({ notation, sides, result })),
    );
    const id = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

    return {
        id,
        roomCode,
        dice,
        sum: dice.reduce((total, die) => total + die.result, 0),
        createdAt: Date.now(),
        actor,
    };
}

export function isRollRecord(value: unknown): value is RollRecord {
    if (!value || typeof value !== "object") return false;
    const roll = value as Partial<RollRecord>;
    const isValidHeader = typeof roll.id === "string"
        && typeof roll.roomCode === "string"
        && /^\d{6}$/.test(roll.roomCode)
        && Number.isInteger(roll.sum)
        && Number.isFinite(roll.createdAt);

    if (!isValidHeader) return false;
    if (Array.isArray(roll.dice)) {
        return roll.dice.length > 0
            && roll.dice.length <= MAX_POOL_DICE
            && roll.dice.every((die) => die
                && typeof die.notation === "string"
                && Number.isInteger(die.sides)
                && die.sides >= 2
                && die.sides <= MAX_DIE_SIDES
                && Number.isInteger(die.result)
                && die.result >= 1
                && die.result <= die.sides)
            && roll.sum === roll.dice.reduce((total, die) => total + die.result, 0);
    }

    return Number.isInteger(roll.sides)
        && (roll.sides ?? 0) >= 2
        && (roll.sides ?? 0) <= MAX_DIE_SIDES
        && Number.isInteger(roll.quantity)
        && (roll.quantity ?? 0) >= 1
        && (roll.quantity ?? 0) <= MAX_DICE_QUANTITY
        && Array.isArray(roll.results)
        && roll.results.length === roll.quantity
        && roll.results.every((result) => Number.isInteger(result) && result >= 1 && result <= (roll.sides ?? 0))
        && roll.sum === roll.results.reduce((total, result) => total + result, 0);
}

export function formatDie(sides: number) {
    return sides === MAX_DIE_SIDES ? "d∞" : `d${sides}`;
}

export function getRecordDice(record: RollRecord): RolledDie[] {
    if (record.dice) return record.dice;
    const sides = record.sides ?? 20;
    return (record.results ?? []).map((result) => ({ notation: formatDie(sides), sides, result }));
}
