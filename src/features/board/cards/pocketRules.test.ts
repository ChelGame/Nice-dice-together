import assert from "node:assert/strict";
import test from "node:test";
import { CHARACTER_POCKET_ID, type BoardCard } from "./cardTypes";
import { canPocketCard, validPocketId } from "./pocketRules";

const character: BoardCard = { id: CHARACTER_POCKET_ID, kind: "character", x: 0, y: 0 };
const master: BoardCard = { id: "master", kind: "master", title: "Стол", notes: "", materials: "", x: 0, y: 0 };
const wolf: BoardCard = { id: "wolf", kind: "mob", templateId: "wolf", x: 0, y: 0 };
const note: BoardCard = { id: "note", kind: "note", title: "Заметка", body: "", ownerId: "alice", ownerLabel: "Игрок", x: 0, y: 0 };
const cards = [character, master, wolf, note];

test("master can put any card into a pocket, including a creature", () => {
    for (const card of cards) assert.equal(canPocketCard(card, "gm", "alice"), true);
    assert.equal(validPocketId(wolf, master.id, cards, "gm", "alice"), master.id);
    assert.equal(validPocketId(character, master.id, cards, "gm", "alice"), master.id);
});

test("players can only pocket their own notes", () => {
    assert.equal(validPocketId(note, character.id, cards, "player", "alice"), character.id);
    assert.equal(validPocketId(note, character.id, cards, "player", "bob"), undefined);
    assert.equal(validPocketId(wolf, character.id, cards, "player", "alice"), undefined);
    assert.equal(validPocketId(master, character.id, cards, "player", "alice"), undefined);
});

test("pockets reject invalid targets and nested cycles", () => {
    assert.equal(validPocketId(wolf, note.id, cards, "gm", "alice"), undefined);
    assert.equal(validPocketId(wolf, "missing", cards, "gm", "alice"), undefined);
    assert.equal(validPocketId(master, master.id, cards, "gm", "alice"), undefined);
    const nested = [{ ...character, pocketedBy: master.id }, master];
    assert.equal(validPocketId(master, character.id, nested, "gm", "alice"), undefined);
    assert.equal(validPocketId(wolf, character.id, nested, "gm", "alice"), character.id);
});
