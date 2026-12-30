"use client";

import { useMemo } from "react";
import { ABILITIES, sanitizeInteger, type AbilityKey, type CharacterField, type CharacterSheet, type CharacterSkill, type ProficiencyLevel } from "../character";
import { CharacterField as Field } from "./CharacterField";
import styles from "../CharacterCard.module.css";

type Props = {
    character: CharacterSheet;
    onFieldChange: (field: CharacterField, value: string) => void;
    onAbilityChange: (ability: AbilityKey, value: string) => void;
    onSkillChange: (id: string, patch: Partial<CharacterSkill>) => void;
    onSkillAdd: (ability: AbilityKey) => void;
    onSkillRemove: (id: string) => void;
};

const proficiencyLabels: Record<ProficiencyLevel, string> = {
    none: "Нет",
    proficient: "Владение",
    expertise: "Мастерство",
};

/** Character scores, skill checks, and saving-throw values live together on this tab. */
export function CharacterCharacteristicsTab({ character, onFieldChange, onAbilityChange, onSkillChange, onSkillAdd, onSkillRemove }: Props) {
    const groupedSkills = useMemo(
        () => new Map(ABILITIES.map((ability) => [ability.id, character.skills.filter((skill) => skill.ability === ability.id)])),
        [character.skills],
    );

    return (
        <>
            <h3 className={styles.sectionTitle}>ОСНОВНЫЕ ХАРАКТЕРИСТИКИ</h3>
            <div className={styles.abilityGrid}>
                {ABILITIES.map((ability) => (
                    <label className={styles.ability} key={ability.id}>
                        <span title={ability.full}>{ability.short}<small>{ability.id.toUpperCase()}</small></span>
                        <input aria-label={ability.full} type="number" min="1" max="30" step="1" inputMode="numeric" value={character.abilities[ability.id]} onChange={(event) => onAbilityChange(ability.id, sanitizeInteger(event.target.value, 1, 30))} />
                    </label>
                ))}
            </div>

            <p className={`${styles.helperText} ui-hint`}>Бонусы навыков и спасбросков можно перенести из листа и отредактировать вручную.</p>
            <div className={styles.skillAbilityGrid}>
                {ABILITIES.map((ability) => (
                    <section className={styles.skillGroup} key={ability.id}>
                        <header><h3>{ability.full}</h3><button type="button" onClick={() => onSkillAdd(ability.id)} aria-label={`Добавить навык: ${ability.full}`}>+</button></header>
                        {groupedSkills.get(ability.id)?.map((skill) => (
                            <div className={styles.skillRow} key={skill.id}>
                                <input className={styles.skillName} aria-label={`Навык ${skill.name}`} value={skill.name} onChange={(event) => onSkillChange(skill.id, { name: event.target.value })} />
                                <select aria-label={`Владение: ${skill.name}`} value={skill.proficiency} onChange={(event) => onSkillChange(skill.id, { proficiency: event.target.value as ProficiencyLevel })}>
                                    {Object.entries(proficiencyLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                </select>
                                <input className={styles.skillBonus} aria-label={`Бонус: ${skill.name}`} placeholder="+0" value={skill.bonus} onChange={(event) => onSkillChange(skill.id, { bonus: event.target.value })} />
                                {skill.id.startsWith("custom-") ? <button className={styles.removeSkill} type="button" onClick={() => onSkillRemove(skill.id)} aria-label={`Удалить навык ${skill.name}`}>×</button> : <span aria-hidden="true" />}
                            </div>
                        ))}
                    </section>
                ))}
            </div>

            <Field label="Бонусы спасбросков" value={character.savingThrows} onChange={(value) => onFieldChange("savingThrows", value)} multiline />
        </>
    );
}
