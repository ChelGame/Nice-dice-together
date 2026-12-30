"use client";

import { useRef, useState } from "react";
import type { CharacterSheet, CharacterSheetPatch } from "@features/character/character";
import { exportCharacterToPdf, getCharacterFromPdf, type CharacterPdfImport } from "./characterPdf";
import styles from "./CharacterPdfTools.module.css";

type Props = {
    character: CharacterSheet;
    onImport: (character: CharacterSheetPatch) => void;
};

export function CharacterPdfTools({ character, onImport }: Props) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [pending, setPending] = useState<{ fileName: string; result: CharacterPdfImport } | null>(null);
    const [busy, setBusy] = useState<"import" | "export" | null>(null);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const importedAbilities = pending?.result.character.abilities
        ? Object.entries(pending.result.character.abilities).map(([key, value]) => `${key.toUpperCase()} ${value}`).join(" · ")
        : "";
    const previewFields: [string, string][] = pending ? ([
        ["Имя", pending.result.character.name ?? ""],
        ["Класс", pending.result.character.className ?? ""],
        ["Раса", pending.result.character.race ?? ""],
        ["Опыт", pending.result.character.experience ? `${pending.result.character.experience} XP` : ""],
        ["Доспех", pending.result.character.armorClass ?? ""],
        ["Бонус мастерства", pending.result.character.proficiencyBonus ?? ""],
        ["Характеристики", importedAbilities],
        ["Спасброски", pending.result.character.savingThrows ?? ""],
        ["Доспехи и оружие", pending.result.character.armorWeapons ?? ""],
        ["Инструменты и языки", pending.result.character.toolsLanguages ?? ""],
        ["Хиты", pending.result.character.hpCurrent || pending.result.character.hpMax
            ? `${pending.result.character.hpCurrent ?? "—"} / ${pending.result.character.hpMax ?? "—"}`
            : ""],
        ["Скорость", pending.result.character.speed ?? ""],
        ["Предыстория", pending.result.character.background ?? ""],
    ] as [string, string][]).filter(([, value]) => value.trim()) : [];

    async function choosePdf(file?: File) {
        if (!file) return;
        setBusy("import");
        setPending(null);
        setError("");
        setMessage("");
        try {
            const result = await getCharacterFromPdf(file);
            setPending({ fileName: file.name, result });
            setMessage(`Найдено полей: ${result.importedFields.length}`);
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Не удалось прочитать PDF.");
        } finally {
            setBusy(null);
        }
    }

    function applyImport() {
        if (!pending) return;
        onImport(pending.result.character);
        setMessage(`Данные из «${pending.fileName}» перенесены в карточку.`);
        setPending(null);
        setError("");
    }

    async function downloadPdf() {
        setBusy("export");
        setError("");
        setMessage("");
        try {
            const blob = await exportCharacterToPdf(character);
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            const slug = character.name.trim().replace(/[^\p{L}\p{N}-]+/gu, "-").replace(/^-+|-+$/g, "") || "character";
            link.href = url;
            link.download = `${slug}-nice-dice-together.pdf`;
            link.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
            setMessage("PDF скачан.");
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Не удалось создать PDF.");
        } finally {
            setBusy(null);
        }
    }

    return (
        <section className={styles.tools} aria-label="Импорт и экспорт карточки персонажа">
            <input
                ref={inputRef}
                className={styles.fileInput}
                type="file"
                accept="application/pdf,.pdf"
                onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    void choosePdf(file);
                }}
            />
            <div className={styles.actions}>
                <button type="button" onClick={() => inputRef.current?.click()} disabled={busy !== null}>
                    {busy === "import" ? "Читаю PDF…" : "Импорт PDF"}
                </button>
                <button type="button" onClick={() => void downloadPdf()} disabled={busy !== null}>
                    {busy === "export" ? "Создаю PDF…" : "Скачать PDF"}
                </button>
            </div>
            {pending && (
                <div className={styles.preview}>
                    <div><strong>{pending.fileName}</strong><span>{message} · {pending.result.format === "long-story-short" ? "Long Story Short" : "текстовый PDF"}</span></div>
                    <details>
                        <summary>Проверить найденные значения</summary>
                        <dl className={styles.fieldPreview}>
                            {previewFields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                        </dl>
                    </details>
                    {pending.result.warnings.length > 0 && <details><summary>Проверить замечания</summary><ul>{pending.result.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul></details>}
                    <button type="button" className={styles.applyButton} onClick={applyImport}>Перенести в карточку</button>
                </div>
            )}
            {error && <p className={styles.error} role="alert">{error}</p>}
            {message && !pending && <p className={styles.message} role="status">{message}</p>}
        </section>
    );
}
