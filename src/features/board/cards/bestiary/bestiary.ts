export type AbilityScores = {
    str: number;
    dex: number;
    con: number;
    int: number;
    wis: number;
    cha: number;
};

export type BestiaryMob = {
    id: string;
    name: string;
    biome: string;
    size: string;
    creatureType: string;
    armorClass: number;
    hitPoints: number;
    speed: number;
    challenge: string;
    abilities: AbilityScores;
    trait: string;
    attack: string;
};

// Small, self-contained starter stat blocks. Add future creatures by biome here.
export const BESTIARY: BestiaryMob[] = [
    { id: "giant-rat", name: "Гигантская крыса", biome: "Подземелье", size: "Маленький", creatureType: "Зверь", armorClass: 12, hitPoints: 7, speed: 9, challenge: "1/8", abilities: { str: 7, dex: 15, con: 11, int: 2, wis: 10, cha: 4 }, trait: "Острый нюх. Преимущество на проверки Мудрости (Восприятие), основанные на обонянии.", attack: "Укус: +4 к попаданию, 1d4 + 2 колющего урона." },
    { id: "goblin", name: "Гоблин", biome: "Подземелье", size: "Маленький", creatureType: "Гуманоид", armorClass: 15, hitPoints: 7, speed: 9, challenge: "1/4", abilities: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 }, trait: "Проворный отход. Может отступить или спрятаться бонусным действием.", attack: "Ятаган: +4 к попаданию, 1d6 + 2 рубящего урона." },
    { id: "skeleton", name: "Скелет", biome: "Развалины", size: "Средний", creatureType: "Нежить", armorClass: 13, hitPoints: 13, speed: 9, challenge: "1/4", abilities: { str: 10, dex: 14, con: 15, int: 6, wis: 8, cha: 5 }, trait: "Уязвимость к дробящему урону; иммунитет к яду.", attack: "Короткий меч: +4 к попаданию, 1d6 + 2 колющего урона." },
    { id: "zombie", name: "Зомби", biome: "Развалины", size: "Средний", creatureType: "Нежить", armorClass: 8, hitPoints: 22, speed: 6, challenge: "1/4", abilities: { str: 13, dex: 6, con: 16, int: 3, wis: 6, cha: 5 }, trait: "Стойкость нежити. Может остаться с 1 HP после получения смертельного урона.", attack: "Удар: +3 к попаданию, 1d6 + 1 дробящего урона." },
    { id: "wolf", name: "Волк", biome: "Лес", size: "Средний", creatureType: "Зверь", armorClass: 13, hitPoints: 11, speed: 12, challenge: "1/4", abilities: { str: 12, dex: 15, con: 12, int: 3, wis: 12, cha: 6 }, trait: "Тактика стаи. Преимущество на атаку, если рядом с целью есть союзник.", attack: "Укус: +4 к попаданию, 2d4 + 2 колющего урона." },
    { id: "bandit", name: "Разбойник", biome: "Дорога", size: "Средний", creatureType: "Гуманоид", armorClass: 12, hitPoints: 11, speed: 9, challenge: "1/8", abilities: { str: 11, dex: 12, con: 12, int: 10, wis: 10, cha: 10 }, trait: "Обычный вооружённый противник без особых черт.", attack: "Короткий меч: +3 к попаданию, 1d6 + 1 колющего урона." },
];
