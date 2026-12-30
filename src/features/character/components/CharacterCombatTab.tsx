import type { CharacterField, CharacterSheet } from "../character";
import { CharacterField as Field } from "./CharacterField";
import styles from "../CharacterCard.module.css";

type Props = {
    character: CharacterSheet;
    onFieldChange: (field: CharacterField, value: string) => void;
};

/** Combat-only details stay here; the global proficiency bonus is shown once in Overview. */
export function CharacterCombatTab({ character, onFieldChange }: Props) {
    return (
        <>
            <h3 className={styles.sectionTitle}>БОЕВЫЕ ПАРАМЕТРЫ</h3>
            <div className={styles.quickStatsGrid}>
                <Field label="Кость хитов" value={character.hitDice} onChange={(value) => onFieldChange("hitDice", value)} />
                <Field label="Спасброски от смерти · успехи" value={character.deathSavesSuccess} onChange={(value) => onFieldChange("deathSavesSuccess", value)} numeric max={3} />
                <Field label="Спасброски от смерти · провалы" value={character.deathSavesFailure} onChange={(value) => onFieldChange("deathSavesFailure", value)} numeric max={3} />
            </div>
            <Field label="Атаки и оружие" value={character.attacks} onChange={(value) => onFieldChange("attacks", value)} multiline />
            <Field label="Прочие боевые бонусы и модификаторы" value={character.bonuses} onChange={(value) => onFieldChange("bonuses", value)} multiline />
        </>
    );
}
