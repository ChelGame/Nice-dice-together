import type { CharacterField, CharacterSheet } from "../character";
import { CharacterField as Field } from "./CharacterField";
import styles from "../CharacterCard.module.css";

type Props = {
    character: CharacterSheet;
    onFieldChange: (field: CharacterField, value: string) => void;
};

/** Features, spells, and free-form notes are kept together and are not repeated under Gear. */
export function CharacterDetailsTab({ character, onFieldChange }: Props) {
    return (
        <>
            <h3 className={styles.sectionTitle}>МАГИЯ</h3>
            <div className={styles.fieldGrid}>
                <Field label="Заклинательная характеристика" value={character.spellcastingAbility} onChange={(value) => onFieldChange("spellcastingAbility", value)} />
                <Field label="Сложность спасброска" value={character.spellSaveDC} onChange={(value) => onFieldChange("spellSaveDC", value)} numeric max={99} />
                <Field label="Бонус атаки заклинанием" value={character.spellAttackBonus} onChange={(value) => onFieldChange("spellAttackBonus", value)} />
            </div>
            <Field label="Заклинания" value={character.spells} onChange={(value) => onFieldChange("spells", value)} multiline />

            <h3 className={styles.sectionTitle}>ЧЕРТЫ И ЗАМЕТКИ</h3>
            <Field label="Черты и особенности" value={character.features} onChange={(value) => onFieldChange("features", value)} multiline />
            <Field label="Заметки" value={character.notes} onChange={(value) => onFieldChange("notes", value)} multiline />
        </>
    );
}
