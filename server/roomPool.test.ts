import assert from "node:assert/strict";
import test from "node:test";
import { sampleRoomCodes } from "./roomPool";

test("samples the entire six-digit range and skips blocked numbers", () => {
    assert.deepEqual(sampleRoomCodes([1, 2, 999999], 1, () => 0), ["000003"]);
    assert.deepEqual(sampleRoomCodes([1, 2, 999999], 1, () => 0.9999999), ["999998"]);
    assert.deepEqual(sampleRoomCodes([], 1, () => 0), ["000001"]);
    assert.deepEqual(sampleRoomCodes([], 1, () => 0.9999999), ["999999"]);
});

test("samples distinct codes without zero or duplicates", () => {
    const codes = sampleRoomCodes([0, 1, 1, 100000], 32, () => 0);
    assert.equal(new Set(codes).size, 32);
    assert(codes.every((code) => /^\d{6}$/.test(code) && !["000000", "000001", "100000"].includes(code)));
});
