import {
    ABILITIES,
    SKILL_DEFAULTS,
    getLevelForExperience,
    type AbilityKey,
    type CharacterSheet,
    type CharacterSheetPatch,
    type CharacterSkill,
    type CoinKey,
} from "@features/character/character";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

export type CharacterPdfImport = {
    format: "long-story-short" | "generic-text-pdf";
    character: CharacterSheetPatch;
    importedFields: string[];
    warnings: string[];
};

type PdfToken = { text: string; x: number; y: number; width: number };
type PdfPageText = { tokens: PdfToken[]; width: number; height: number };
type NumericAnchor = { x: number; y: number; text: string };
type LssProficiencyMarks = { skills: Set<string>; armorWeapons: string };

const ABILITY_HEADINGS: Record<AbilityKey, string> = {
    str: "СИЛА",
    dex: "ЛОВКОСТЬ",
    con: "ТЕЛОСЛОЖЕНИЕ",
    int: "ИНТЕЛЛЕКТ",
    wis: "МУДРОСТЬ",
    cha: "ХАРИЗМА",
};

const COIN_LABELS: Record<CoinKey, string> = {
    copper: "ММ",
    silver: "СМ",
    gold: "ЗМ",
    platinum: "ПМ",
};

const MAX_PDF_BYTES = 25 * 1024 * 1024;
const MAX_PDF_PAGES = 30;
const EMPTY_PAGE: PdfPageText = { tokens: [], width: 0, height: 0 };

function normalize(value: string) {
    return value
        .normalize("NFKC")
        .toLocaleLowerCase("ru-RU")
        .replace(/ё/g, "е")
        .replace(/[^a-zа-я0-9]+/gi, " ")
        .trim();
}

function textAt(page: PdfPageText, label: string, occurrence = 0) {
    const wanted = normalize(label);
    let seen = 0;
    for (const token of page.tokens) {
        if (normalize(token.text) !== wanted) continue;
        if (seen === occurrence) return token;
        seen += 1;
    }
    return undefined;
}

function textAtRegion(page: PdfPageText, label: string, region: { minX: number; maxX: number; minY: number; maxY: number }) {
    const wanted = normalize(label);
    return page.tokens.find((token) => normalize(token.text) === wanted
        && token.x >= region.minX && token.x <= region.maxX
        && token.y >= region.minY && token.y <= region.maxY);
}

function isSignedInteger(value: string) {
    return /^[+-]?\d{1,9}$/.test(value.trim());
}

// PDF text items are emitted in drawing order, which can jump between columns.
// Pair labels and values by page coordinates instead of taking adjacent text items.
function textNearLabel(page: PdfPageText, label: string, direction: "above" | "below", occurrence = 0) {
    const anchor = textAt(page, label, occurrence);
    if (!anchor) return "";
    return textNearAnchor(page, anchor, label, direction);
}

function textNearAnchor(page: PdfPageText, anchor: PdfToken, label: string, direction: "above" | "below") {
    const candidates = page.tokens.filter((token) => {
        const deltaY = token.y - anchor.y;
        const verticalMatch = direction === "above" ? deltaY >= -24 && deltaY <= -3 : deltaY >= 3 && deltaY <= 32;
        return verticalMatch
            && Math.abs(token.x - anchor.x) <= 125
            && normalize(token.text) !== normalize(label)
            && !isSignedInteger(token.text);
    });
    candidates.sort((left, right) => {
        const score = (token: PdfToken) => Math.abs(Math.abs(token.y - anchor.y) - 11) + Math.abs(token.x - anchor.x) * 0.08;
        return score(left) - score(right);
    });
    return candidates[0]?.text.trim() ?? "";
}

function nearestNumber(
    page: PdfPageText,
    anchor: NumericAnchor,
    options: { minY?: number; maxY?: number; minX?: number; maxX?: number } = {},
) {
    const candidates = page.tokens.filter((token) => {
        if (!isSignedInteger(token.text)) return false;
        const dx = token.x - anchor.x;
        const dy = token.y - anchor.y;
        return dx >= (options.minX ?? -28) && dx <= (options.maxX ?? 90)
            && dy >= (options.minY ?? -18) && dy <= (options.maxY ?? 32);
    });
    candidates.sort((left, right) => {
        const score = (token: PdfToken) => Math.abs(token.y - anchor.y) + Math.abs(token.x - anchor.x) * 0.08;
        return score(left) - score(right);
    });
    return candidates[0]?.text.trim() ?? "";
}

function numberBelow(page: PdfPageText, label: string) {
    const anchor = textAt(page, label);
    if (!anchor) return "";
    return nearestNumber(page, anchor, { minY: 7, maxY: 42, minX: -32, maxX: 100 });
}

function abilityScoreBelow(page: PdfPageText, label: string) {
    const anchor = textAt(page, label);
    if (!anchor) return "";

    // LSS prints the raw score below and to the right of each stat name; the signed modifier
    // sits to the left. Accept only an unsigned 1–30 score so the two cannot be confused.
    const candidates = page.tokens.filter((token) => {
        const score = Number(token.text);
        const deltaX = token.x - anchor.x;
        const deltaY = token.y - anchor.y;
        return /^\d{1,2}$/.test(token.text)
            && score >= 1 && score <= 30
            && deltaX >= 12 && deltaX <= 90
            && deltaY >= 12 && deltaY <= 42;
    });
    candidates.sort((left, right) => {
        const score = (token: PdfToken) => Math.abs((token.y - anchor.y) - 26) + Math.abs((token.x - anchor.x) - 28) * 0.15;
        return score(left) - score(right);
    });
    return candidates[0]?.text.trim() ?? "";
}

function numberBeside(page: PdfPageText, token: PdfToken) {
    return nearestNumber(page, token, { minY: -5, maxY: 8, minX: -34, maxX: 9 });
}

function numberNearCoin(page: PdfPageText, label: string) {
    const anchor = textAt(page, label);
    if (!anchor) return "";
    return nearestNumber(page, anchor, { minY: 6, maxY: 24, minX: -5, maxX: 24 });
}

function numberAboveLabel(page: PdfPageText, label: string) {
    const anchor = textAt(page, label);
    if (!anchor) return "";
    return nearestNumber(page, anchor, { minY: -25, maxY: -4, minX: -8, maxX: 35 });
}

function readSavingThrowBonus(page: PdfPageText, ability: AbilityKey) {
    const heading = textAt(page, ABILITY_HEADINGS[ability]);
    if (!heading) return "";
    const candidates = page.tokens.filter((token) => {
        const deltaY = token.y - heading.y;
        return normalize(token.text) === "спасбросок"
            && deltaY >= 45 && deltaY <= 80
            && Math.abs(token.x - heading.x) <= 18;
    });
    candidates.sort((left, right) => {
        const score = (token: PdfToken) => Math.abs((token.y - heading.y) - 62) + Math.abs(token.x - heading.x) * 0.15;
        return score(left) - score(right);
    });
    return candidates[0] ? numberBeside(page, candidates[0]) : "";
}

function readSkillBonus(page: PdfPageText, skill: CharacterSkill) {
    const wanted = normalize(skill.name);
    const firstWords = wanted.split(" ").slice(0, 2).join(" ");
    const label = page.tokens.find((token) => {
        const value = normalize(token.text);
        return value === wanted || (firstWords.length > 3 && value.startsWith(firstWords));
    });
    return label ? numberBeside(page, label) : "";
}

function rowText(tokens: PdfToken[], yTolerance = 3) {
    const sorted = [...tokens].sort((left, right) => left.y - right.y || left.x - right.x);
    const rows: { y: number; tokens: PdfToken[] }[] = [];
    for (const token of sorted) {
        const row = rows.find((candidate) => Math.abs(candidate.y - token.y) <= yTolerance);
        if (row) row.tokens.push(token);
        else rows.push({ y: token.y, tokens: [token] });
    }
    return rows
        .sort((left, right) => left.y - right.y)
        .map((row) => row.tokens.sort((left, right) => left.x - right.x).map((token) => token.text.trim()).filter((text) => text && text !== "/").join(" ").trim())
        .filter(Boolean);
}

function parseTreasure(page: PdfPageText) {
    return page.tokens
        .filter((token) => token.y >= 580 && token.x >= 230 && token.x < 400 && token.text.trim())
        .sort((left, right) => left.y - right.y)
        .map((token) => {
            const count = page.tokens.find((candidate) => isSignedInteger(candidate.text)
                && candidate.x > 480
                && Math.abs(candidate.y - token.y) < 4);
            return `${token.text.trim()}${count ? ` × ${count.text.trim()}` : ""}`;
        });
}

function parseLongStoryShort(pages: PdfPageText[], importedAvatar: string, proficiencies: LssProficiencyMarks): CharacterPdfImport {
    const [first = EMPTY_PAGE, second = EMPTY_PAGE, third = EMPTY_PAGE, fourth = EMPTY_PAGE] = pages;
    const character: CharacterSheetPatch = {};
    const importedFields: string[] = [];
    const warnings: string[] = [];
    const assign = <K extends keyof CharacterSheetPatch>(key: K, value: CharacterSheetPatch[K] | undefined, label: string) => {
        if (value === undefined || value === "") return;
        character[key] = value as never;
        importedFields.push(label);
    };

    const name = textNearLabel(first, "ИМЯ ПЕРСОНАЖА", "above");
    // There are two «КЛАСС» labels on this template; use the identity block, not armor class.
    const classLabel = textAtRegion(first, "КЛАСС", { minX: 100, maxX: 220, minY: 55, maxY: 95 });
    const className = classLabel ? textNearAnchor(first, classLabel, "КЛАСС", "above") : "";
    const subclass = textNearLabel(first, "ПОДКЛАСС", "above");
    const classValue = [className, subclass].filter(Boolean).join(" — ");
    assign("name", name, "имя");
    assign("background", textNearLabel(first, "ПРЕДЫСТОРИЯ", "above"), "предысторию");
    assign("className", classValue, "класс");
    assign("race", textNearLabel(first, "ВИД", "above"), "расу");
    assign("armorClass", numberBelow(first, "ЗАЩИТЫ"), "класс доспеха");
    assign("experience", numberAboveLabel(first, "ОПЫТ"), "опыт");
    assign("proficiencyBonus", numberBelow(first, "БОНУС ВЛАДЕНИЯ"), "бонус мастерства");
    assign("initiative", numberBelow(first, "ИНИЦИАТИВА"), "инициативу");
    assign("speed", numberBelow(first, "СКОРОСТЬ") ? `${numberBelow(first, "СКОРОСТЬ")} фт` : undefined, "скорость");
    assign("passivePerception", numberBelow(first, "П. ВОСПРИЯТИЕ"), "пассивное восприятие");
    assign("hpCurrent", numberAboveLabel(first, "ТЕКУЩИЕ"), "текущие HP");
    assign("hpMax", numberAboveLabel(first, "МАКСИМУМ"), "максимальные HP");
    assign("hpTemp", "0", "временные HP (0)");
    assign("hitDice", textNearLabel(first, "КОСТЬ", "above"), "кость хитов");
    assign("alignment", textNearLabel(fourth, "МИРОВОЗЗРЕНИЕ", "below"), "мировоззрение");
    assign("avatarDataUrl", importedAvatar, "портрет");

    const level = numberAboveLabel(first, "УРОВЕНЬ");
    if (level) importedFields.push(`уровень ${level} (будет рассчитан по XP)`);

    const abilities: Partial<CharacterSheet["abilities"]> = {};
    for (const ability of ABILITIES) {
        const score = abilityScoreBelow(first, ABILITY_HEADINGS[ability.id]);
        if (score) {
            abilities[ability.id] = score;
            importedFields.push(ability.full);
        }
    }
    if (Object.keys(abilities).length) character.abilities = abilities;

    const skillBonusMap = new Map<string, string>();
    for (const skill of SKILL_DEFAULTS) {
        const bonus = readSkillBonus(first, skill);
        if (bonus) skillBonusMap.set(skill.id, bonus);
    }
    if (skillBonusMap.size) {
        character.skills = SKILL_DEFAULTS.map((skill) => ({
            ...skill,
            bonus: skillBonusMap.get(skill.id) ?? skill.bonus,
            proficiency: proficiencies.skills.has(skill.id) ? "proficient" : "none",
        }));
        importedFields.push("бонусы и владение навыками");
    }

    const saveBonuses = ABILITIES.map((ability) => {
        const bonus = readSavingThrowBonus(first, ability.id);
        return bonus ? `${ability.short} ${bonus}` : "";
    }).filter(Boolean);
    assign("savingThrows", saveBonuses.join(" · "), "спасброски");

    const languagesAnchor = textAt(first, "ВЛАДЕНИЕ ИНСТРУМЕНТАМИ И ЯЗЫКАМИ");
    if (languagesAnchor) {
        const values = rowText(first.tokens.filter((token) => token.y > languagesAnchor.y + 5
            && token.y < languagesAnchor.y + 72
            && token.x < 225
            && !isSignedInteger(token.text)
            && !["языки", "инструменты", "/"].includes(normalize(token.text))), 8);
        assign("toolsLanguages", [...new Set(values)].join("\n"), "языки и инструменты");
    }
    assign("armorWeapons", proficiencies.armorWeapons, "владения доспехами и оружием");

    const treasure = parseTreasure(second);
    const equipmentAnchor = textAt(fourth, "СНАРЯЖЕНИЕ");
    const equipped = equipmentAnchor
        ? rowText(fourth.tokens.filter((token) => token.x > 395 && token.y > equipmentAnchor.y + 12 && token.y < equipmentAnchor.y + 75), 9)
        : [];
    assign("equipment", [...equipped, ...treasure].join("\n"), "снаряжение и сокровища");

    const currency: Record<CoinKey, string> = { copper: "0", silver: "0", gold: "0", platinum: "0" };
    for (const coin of Object.keys(COIN_LABELS) as CoinKey[]) {
        currency[coin] = numberNearCoin(fourth, COIN_LABELS[coin]) || "0";
    }
    assign("coins", currency, "баланс монет");
    const electrum = numberNearCoin(fourth, "ЭМ");
    if (electrum && electrum !== "0") assign("currencyNotes", `Монеты электрума: ${electrum}`, "электрум (заметка)");

    const attacks = rowText(first.tokens.filter((token) => token.x >= 238 && token.x < 380 && token.y > 585 && token.y < 715));
    assign("attacks", attacks.join("\n"), "атаки");

    const featureLines = rowText(first.tokens.filter((token) => token.x >= 240 && token.x < 340 && token.y > 265 && token.y < 545))
        .concat(rowText(first.tokens.filter((token) => token.x >= 410 && token.x < 565 && token.y > 585 && token.y < 655)))
        .filter((line) => !/^[-+]?\d+(?:\s|$)/.test(line)
            && !/^\d+\s*\/\s*\d+$/.test(line)
            && normalize(line) !== "владение оружием");
    assign("features", [...new Set(featureLines)].join("\n"), "черты и особенности");

    const notes = third.tokens.filter((token) => normalize(token.text) !== "заметки").map((token) => token.text.trim()).filter(Boolean);
    assign("notes", notes.join("\n"), "заметки");

    if (importedAvatar) warnings.push("Портрет со страницы PDF добавлен на карточку.");
    else warnings.push("Портрет из PDF не найден; его можно загрузить отдельно на карточке.");
    warnings.push("Экспертизу навыков, владение спасбросками и вдохновение проверьте вручную; базовые отметки владения навыками и снаряжением распознаются отдельно.");
    warnings.push("Курс монет и незаполненные поля сохранены как были на карточке.");

    return { format: "long-story-short", character, importedFields, warnings };
}

function genericLabelValue(pages: PdfPageText[], aliases: string[]) {
    const wanted = aliases.map(normalize);
    for (const page of pages) {
        const index = page.tokens.findIndex((token) => wanted.includes(normalize(token.text)));
        if (index < 0) continue;
        for (const cursor of [index + 1, index - 1, index + 2, index - 2]) {
            const value = page.tokens[cursor]?.text.trim();
            if (value && !wanted.includes(normalize(value)) && !/^[#:/-]+$/.test(value)) return value;
        }
    }
    return "";
}

function parseGenericTextPdf(pages: PdfPageText[]): CharacterPdfImport {
    const character: CharacterSheetPatch = {};
    const importedFields: string[] = [];
    const warnings = ["Макет не похож на Long Story Short: применён общий поиск стандартных подписей; проверьте перенесённые значения."];
    const values: [keyof CharacterSheet, string, string[]][] = [
        ["name", "", ["Имя персонажа", "Имя героя", "Character Name"]],
        ["className", "", ["Класс", "Class"]],
        ["race", "", ["Раса", "Вид", "Race"]],
        ["background", "", ["Предыстория", "Background"]],
        ["experience", "", ["Опыт", "Experience", "XP"]],
        ["armorClass", "", ["Класс защиты", "Класс доспеха", "Armor Class", "AC"]],
        ["hpCurrent", "", ["Текущие хиты", "Текущие HP", "Current HP"]],
        ["hpMax", "", ["Максимум HP", "Максимальные хиты", "Max HP"]],
        ["initiative", "", ["Инициатива", "Initiative"]],
        ["speed", "", ["Скорость", "Speed"]],
    ];
    for (const [key, , aliases] of values) {
        const value = genericLabelValue(pages, aliases);
        if (!value) continue;
        character[key] = value as never;
        importedFields.push(String(key));
    }
    if (!importedFields.length) throw new Error("Не удалось найти поля персонажа. Этот PDF, возможно, отсканирован или использует другой макет.");
    warnings.push("Проверьте каждое значение перед продолжением; формат PDF не распознан как конкретный лист.");
    return { format: "generic-text-pdf", character, importedFields, warnings };
}

async function renderPage(pdf: PDFDocumentProxy, pageNumber: number, scale: number): Promise<{ canvas: HTMLCanvasElement; page: PDFPageProxy; scale: number }> {
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const canvasContext = canvas.getContext("2d", { willReadFrequently: true });
    if (!canvasContext) throw new Error("Браузер не смог открыть холст PDF.");
    await page.render({ canvas, canvasContext, viewport }).promise;
    return { canvas, page, scale };
}

async function extractLssAvatar(pdf: PDFDocumentProxy, pageInfo: PdfPageText) {
    if (pageInfo.tokens.every((token) => normalize(token.text) !== "портрет")) return "";
    const { canvas, scale } = await renderPage(pdf, 2, 1.6);
    const crop = document.createElement("canvas");
    crop.width = 320;
    crop.height = 400;
    const context = crop.getContext("2d");
    if (!context) return "";
    const sourceX = 34 * scale;
    const sourceY = 43 * scale;
    const sourceWidth = 190 * scale;
    const sourceHeight = 239 * scale;
    context.drawImage(canvas, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, crop.width, crop.height);
    return crop.toDataURL("image/jpeg", 0.84);
}

async function readLssProficiencyMarks(pdf: PDFDocumentProxy, page: PdfPageText): Promise<LssProficiencyMarks> {
    const { canvas, scale } = await renderPage(pdf, 1, 2);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const skills = new Set<string>();
    if (!context) return { skills, armorWeapons: "" };
    for (const skill of SKILL_DEFAULTS) {
        const wanted = normalize(skill.name);
        const firstWords = wanted.split(" ").slice(0, 2).join(" ");
        const token = page.tokens.find((candidate) => {
            const value = normalize(candidate.text);
            return value === wanted || (firstWords.length > 3 && value.startsWith(firstWords));
        });
        if (!token) continue;
        const centerX = Math.round((token.x - 20) * scale);
        const centerY = Math.round((token.y - 1) * scale);
        const image = context.getImageData(Math.max(0, centerX - 1), Math.max(0, centerY - 1), 3, 3);
        let darkPixels = 0;
        for (let offset = 0; offset < image.data.length; offset += 4) {
            if (image.data[offset] < 110) darkPixels += 1;
        }
        if (darkPixels >= 5) skills.add(skill.id);
    }

    // The LSS template uses filled diamonds for armor and weapon training.
    // Read the marker beside each option so unchecked choices are not imported as proficiencies.
    const selectedOptions: string[] = [];
    const optionGroups = [
        {
            title: "Доспехи",
            labels: ["Лёгкие", "Средние", "Тяжёлые", "Щит"],
            yRange: [615, 630],
            xRange: [65, 225],
        },
        {
            title: "Оружие",
            labels: ["Простое", "Воинское", "Другое"],
            yRange: [630, 640],
            xRange: [65, 205],
        },
    ];
    for (const group of optionGroups) {
        const selected = group.labels.filter((label) => {
            const token = page.tokens.find((candidate) => normalize(candidate.text) === normalize(label)
                && candidate.y >= group.yRange[0] && candidate.y <= group.yRange[1]
                && candidate.x >= group.xRange[0] && candidate.x <= group.xRange[1]);
            if (!token) return false;
            const centerX = Math.round((token.x - 7.5) * scale);
            const centerY = Math.round((token.y - 1.5) * scale);
            const sample = context.getImageData(Math.max(0, centerX - 2), Math.max(0, centerY - 2), 5, 5);
            let darkPixels = 0;
            for (let offset = 0; offset < sample.data.length; offset += 4) {
                if (sample.data[offset] < 100 && sample.data[offset + 1] < 100 && sample.data[offset + 2] < 100) darkPixels += 1;
            }
            return darkPixels >= 10;
        });
        if (selected.length) selectedOptions.push(`${group.title}: ${selected.join(", ")}`);
    }
    return { skills, armorWeapons: selectedOptions.join("\n") };
}

export async function getCharacterFromPdf(file: File): Promise<CharacterPdfImport> {
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") throw new Error("Выберите файл PDF.");
    if (file.size > MAX_PDF_BYTES) throw new Error("PDF должен быть меньше 25 МБ.");

    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
    const loadingTask = pdfjs.getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
        useSystemFonts: true,
        verbosity: 0,
    });
    try {
        const pdf = await loadingTask.promise;
        if (pdf.numPages > MAX_PDF_PAGES) throw new Error(`В PDF слишком много страниц (максимум ${MAX_PDF_PAGES}).`);
        const pages: PdfPageText[] = [];
        for (let number = 1; number <= pdf.numPages; number += 1) {
            const page = await pdf.getPage(number);
            const content = await page.getTextContent();
            const tokens = content.items
                .filter((item): item is typeof item & { str: string; transform: number[]; width: number } => "str" in item && "transform" in item)
                .map((item) => ({
                    text: item.str.trim(),
                    x: item.transform[4],
                    y: page.view[3] - item.transform[5],
                    width: item.width,
                }))
                .filter((token) => token.text.length > 0);
            pages.push({ tokens, width: page.view[2] - page.view[0], height: page.view[3] - page.view[1] });
        }
        const textLength = pages.reduce((sum, page) => sum + page.tokens.reduce((pageSum, token) => pageSum + token.text.length, 0), 0);
        if (textLength < 24) throw new Error("В PDF не найден текстовый слой. Сканированные листы пока не поддерживаются.");
        const firstText = pages[0]?.tokens.map((token) => token.text).join(" ") ?? "";
        const isLongStoryShort = /long story short/i.test(firstText)
            || (normalize(firstText).includes("имя персонажа") && normalize(firstText).includes("класс защиты"));
        if (!isLongStoryShort) return parseGenericTextPdf(pages);

        const [avatar, proficiencies] = await Promise.all([
            pages[1] ? extractLssAvatar(pdf, pages[1]) : Promise.resolve(""),
            pages[0] ? readLssProficiencyMarks(pdf, pages[0]) : Promise.resolve({ skills: new Set<string>(), armorWeapons: "" }),
        ]);
        return parseLongStoryShort(pages, avatar, proficiencies);
    } catch (error) {
        if (error instanceof Error) throw error;
        throw new Error("Не удалось прочитать этот PDF. Убедитесь, что файл не защищён паролем.");
    } finally {
        await loadingTask.destroy();
    }
}

function display(value: string | undefined, empty = "—") {
    return value?.trim() || empty;
}

function valueBlock(label: string, value: string) {
    return {
        stack: [
            { text: label.toLocaleUpperCase("ru-RU"), style: "fieldLabel" },
            { text: display(value), style: "fieldValue" },
        ],
        margin: [0, 3, 8, 8],
    };
}

function textSection(title: string, value: string) {
    if (!value.trim()) return [];
    return [
        { text: title, style: "sectionTitle", margin: [0, 13, 0, 5] },
        { text: value, style: "body", preserveLeadingSpaces: true },
    ];
}

export async function exportCharacterToPdf(character: CharacterSheet): Promise<Blob> {
    const pdfMakeModule = await import("pdfmake/build/pdfmake");
    await import("pdfmake/build/vfs_fonts");
    const pdfMake = pdfMakeModule.default;
    const skillRows = character.skills.map((skill) => [
        { text: skill.name, style: "tableCell" },
        { text: skill.ability.toUpperCase(), style: "tableMuted" },
        { text: skill.proficiency === "expertise" ? "Мастерство" : skill.proficiency === "proficient" ? "Владение" : "—", style: "tableMuted" },
        { text: display(skill.bonus), style: "tableCell", alignment: "right" },
    ]);
    const abilityColumns = [
        { text: "Характеристика", style: "tableHead" },
        { text: "Значение", style: "tableHead", alignment: "right" },
    ];
    const abilityRows = ABILITIES.map((ability) => [
        { text: ability.full, style: "tableCell" },
        { text: display(character.abilities[ability.id]), style: "tableCell", alignment: "right" },
    ]);
    const coinRows = (Object.keys(COIN_LABELS) as CoinKey[]).map((coin) => [
        { text: COIN_LABELS[coin], style: "tableCell" },
        { text: display(character.coins[coin], "0"), style: "tableCell", alignment: "right" },
    ]);
    const content: unknown[] = [
        {
            columns: [
                {
                    width: "*",
                    stack: [
                        { text: "NICE DICE TOGETHER", style: "brand" },
                        { text: display(character.name, "Новый персонаж"), style: "title" },
                        { text: [display(character.className), display(character.race)].filter((value) => value !== "—").join(" · ") || "Лист персонажа", style: "subtitle" },
                    ],
                },
                ...(character.avatarDataUrl ? [{ image: character.avatarDataUrl, fit: [70, 86], alignment: "right" }] : []),
            ],
            margin: [0, 0, 0, 12],
        },
        {
            columns: [
                valueBlock("Уровень", String(getLevelForExperience(character.experience))),
                valueBlock("Опыт", `${Number(character.experience || 0).toLocaleString("ru-RU")} XP`),
                valueBlock("Класс доспеха", character.armorClass),
                valueBlock("Инициатива", character.initiative),
            ],
        },
        {
            columns: [
                valueBlock("Хиты", `${display(character.hpCurrent, "0")} / ${display(character.hpMax, "0")} (+${display(character.hpTemp, "0")} врем.)`),
                valueBlock("Скорость", character.speed),
                valueBlock("Бонус мастерства", character.proficiencyBonus),
                valueBlock("Истощение", character.exhaustion),
            ],
        },
        {
            columns: [
                valueBlock("Кость хитов", character.hitDice),
                valueBlock("Пассивное восприятие", character.passivePerception),
                valueBlock("Спасброски от смерти · успехи", `${display(character.deathSavesSuccess, "0")} / 3`),
                valueBlock("Спасброски от смерти · провалы", `${display(character.deathSavesFailure, "0")} / 3`),
            ],
        },
        { text: "ХАРАКТЕРИСТИКИ И НАВЫКИ", style: "sectionTitle", margin: [0, 2, 0, 6] },
        {
            columns: [
                {
                    width: 185,
                    table: { widths: ["*", 42], body: [abilityColumns, ...abilityRows] },
                    layout: "lightHorizontalLines",
                },
                {
                    width: "*",
                    table: {
                        headerRows: 1,
                        widths: ["*", 36, 72, 34],
                        body: [[
                            { text: "Навык", style: "tableHead" },
                            { text: "Хар-ка", style: "tableHead" },
                            { text: "Владение", style: "tableHead" },
                            { text: "+/−", style: "tableHead", alignment: "right" },
                        ], ...skillRows],
                    },
                    layout: "lightHorizontalLines",
                },
            ],
            columnGap: 14,
        },
        ...textSection("Спасброски", character.savingThrows),
        ...textSection("Атаки и оружие", character.attacks),
        { text: "ПРОФИЛЬ", style: "sectionTitle", margin: [0, 12, 0, 4] },
        {
            columns: [
                valueBlock("Предыстория", character.background),
                valueBlock("Мировоззрение", character.alignment),
                valueBlock("Вдохновение", character.inspiration ? "Да" : "Нет"),
            ],
        },
        { text: "СНАРЯЖЕНИЕ И ЗАМЕТКИ", style: "sectionTitle", pageBreak: "before", margin: [0, 0, 0, 8] },
        { text: "МОНЕТЫ", style: "sectionTitle", margin: [0, 0, 0, 5] },
        {
            columns: [
                {
                    width: 220,
                    table: { widths: ["*", 52], body: [[{ text: "Номинал", style: "tableHead" }, { text: "Баланс", style: "tableHead", alignment: "right" }], ...coinRows] },
                    layout: "lightHorizontalLines",
                },
                {
                    width: "*",
                    stack: [
                        { text: "Курс обмена", style: "fieldLabel" },
                        { text: `1 СМ = ${character.currencyRates.copperPerSilver} ММ\n1 ЗМ = ${character.currencyRates.silverPerGold} СМ\n1 ПМ = ${character.currencyRates.goldPerPlatinum} ЗМ`, style: "body" },
                    ],
                    margin: [12, 0, 0, 0],
                },
            ],
        },
        ...textSection("Инвентарь и предметы", character.equipment),
        ...textSection("Доспехи и оружие", character.armorWeapons),
        ...textSection("Инструменты и языки", character.toolsLanguages),
        ...textSection("Бонусы и модификаторы", character.bonuses),
        ...textSection("Черты и особенности", character.features),
        ...textSection("Параметры заклинаний", [
            character.spellcastingAbility ? `Характеристика: ${character.spellcastingAbility}` : "",
            character.spellSaveDC ? `Сложность спасброска: ${character.spellSaveDC}` : "",
            character.spellAttackBonus ? `Бонус атаки: ${character.spellAttackBonus}` : "",
        ].filter(Boolean).join(" · ")),
        ...textSection("Заклинания", character.spells),
        ...textSection("Заметки", character.notes),
        ...textSection("Заметки о валюте", character.currencyNotes),
    ];

    const definition = {
        pageSize: "A4",
        pageMargins: [34, 38, 34, 42],
        info: { title: `${character.name || "Персонаж"} — лист персонажа`, author: "Nice Dice Together" },
        defaultStyle: { font: "Roboto", fontSize: 9, color: "#28222c", lineHeight: 1.24 },
        styles: {
            brand: { fontSize: 8, bold: true, color: "#77508a", characterSpacing: 1.4 },
            title: { fontSize: 21, bold: true, color: "#211728", margin: [0, 4, 0, 2] },
            subtitle: { fontSize: 10, color: "#716477" },
            sectionTitle: { fontSize: 11, bold: true, color: "#704781", characterSpacing: 0.7 },
            fieldLabel: { fontSize: 7, bold: true, color: "#8a7a90", characterSpacing: 0.4 },
            fieldValue: { fontSize: 11, bold: true, color: "#2b2331", margin: [0, 3, 0, 0] },
            body: { fontSize: 9, color: "#39313e", lineBreak: false },
            tableHead: { fontSize: 7.5, bold: true, color: "#695a70", fillColor: "#f2edf4", margin: [3, 4, 3, 4] },
            tableCell: { fontSize: 8, color: "#302936", margin: [3, 3, 3, 3] },
            tableMuted: { fontSize: 7.5, color: "#74697b", margin: [3, 3, 3, 3] },
        },
        footer: (currentPage: number, pageCount: number) => ({
            columns: [
                { text: "Nice Dice Together", color: "#8d8094", fontSize: 8 },
                { text: `${currentPage} / ${pageCount}`, alignment: "right", color: "#8d8094", fontSize: 8 },
            ],
            margin: [34, 0, 34, 0],
        }),
        content,
    };

    return pdfMake.createPdf(definition).getBlob();
}
