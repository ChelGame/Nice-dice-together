"use client";

import { sanitizeInteger } from "../character";
import styles from "../CharacterCard.module.css";

type Props = {
    label: string;
    value: string;
    onChange: (value: string) => void;
    multiline?: boolean;
    compact?: boolean;
    numeric?: boolean;
    max?: number;
};

/** Common field control for the card tabs; numeric inputs share the same validation rules. */
export function CharacterField({ label, value, onChange, multiline = false, compact = false, numeric = false, max }: Props) {
    return (
        <label className={`${styles.field} ${compact ? styles.compactField : ""}`}>
            <span>{label}</span>
            {multiline ? (
                <textarea rows={3} value={value} onChange={(event) => onChange(event.target.value)} />
            ) : (
                <input
                    type={numeric ? "number" : "text"}
                    inputMode={numeric ? "numeric" : undefined}
                    min={numeric ? 0 : undefined}
                    max={numeric ? max : undefined}
                    step={numeric ? 1 : undefined}
                    value={value}
                    onChange={(event) => onChange(numeric ? sanitizeInteger(event.target.value, 0, max) : event.target.value)}
                />
            )}
        </label>
    );
}
