"use client";

import { useState, type ChangeEvent } from "react";
import NextImage from "next/image";
import styles from "./CharacterCard.module.css";

type Props = {
    value: string;
    onChange: (value: string) => void;
};

function resizeAvatar(file: File): Promise<string> {
    if (!file.type.startsWith("image/")) return Promise.reject(new Error("Выберите файл изображения."));
    if (file.size > 15 * 1024 * 1024) return Promise.reject(new Error("Изображение должно быть меньше 15 МБ."));

    return new Promise((resolve, reject) => {
        const source = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => {
            URL.revokeObjectURL(source);
            const scale = Math.min(1, 640 / Math.max(image.naturalWidth, image.naturalHeight));
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
            const context = canvas.getContext("2d");
            if (!context) {
                reject(new Error("Не удалось обработать изображение."));
                return;
            }
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL("image/jpeg", 0.84));
        };
        image.onerror = () => {
            URL.revokeObjectURL(source);
            reject(new Error("Не удалось открыть изображение."));
        };
        image.src = source;
    });
}

export function CharacterAvatar({ value, onChange }: Props) {
    const [error, setError] = useState("");

    async function handleChange(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        try {
            onChange(await resizeAvatar(file));
            setError("");
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Не удалось загрузить изображение.");
        }
    }

    return (
        <div className={styles.avatarWrap}>
            <label className={styles.avatarUpload}>
                {value ? <NextImage src={value} alt="Портрет персонажа" width={82} height={96} unoptimized /> : <span aria-hidden="true">＋<small>ПОРТРЕТ</small></span>}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label="Загрузить портрет персонажа" onChange={(event) => void handleChange(event)} />
            </label>
            {value && <button type="button" className={styles.avatarRemove} onClick={() => onChange("")} aria-label="Удалить портрет">×</button>}
            {error && <span className={styles.avatarError} role="status">{error}</span>}
        </div>
    );
}
