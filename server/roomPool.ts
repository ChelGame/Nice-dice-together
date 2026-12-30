const MAX_ROOM_NUMBER = 999_999;

// Sample ranks among the available numbers, then skip occupied numbers.
// This covers the full code range without creating a million room objects.
export function sampleRoomCodes(blocked: number[], count = 32, random = Math.random): string[] {
    const excluded = [...new Set(blocked.filter((n) => Number.isInteger(n) && n >= 1 && n <= MAX_ROOM_NUMBER))].sort((a, b) => a - b);
    const available = MAX_ROOM_NUMBER - excluded.length;
    const size = Math.min(Math.max(0, Math.trunc(count)), available);
    const ranks = new Set<number>();
    // Floyd's sampling algorithm chooses unique ranks without replacement.
    for (let end = available - size + 1; end <= available; end++) {
        const rank = Math.floor(random() * end) + 1;
        ranks.add(ranks.has(rank) ? end : rank);
    }
    return [...ranks].map((rank) => {
        let number = rank;
        for (const blockedNumber of excluded) {
            if (blockedNumber > number) break;
            number++;
        }
        return String(number).padStart(6, "0");
    });
}
