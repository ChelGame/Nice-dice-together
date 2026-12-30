"use client";

import { useState } from "react";
import { useLocalPreference } from "@features/rooms/useLocalPreference";
import styles from "./BoardAppearanceCard.module.css";

// Color and grid are personal preferences. Room names are stored with the room.
export function useBoardAppearance(roomCode: string) {
    const [grid, setGrid] = useLocalPreference("nice-dice:board-grid:v1:" + roomCode, "on");
    const [color, setColor] = useLocalPreference("nice-dice:board-color:v1:" + roomCode, "#050607");
    return {
        gridVisible: grid !== "off",
        setGridVisible: (visible: boolean) => setGrid(visible ? "on" : "off"),
        backgroundColor: /^#[\da-f]{6}$/i.test(color) ? color : "#050607",
        setBackgroundColor: setColor,
    };
}

type Props = {
    roomCode: string;
    roomName: string;
    roomPassword: string;
    gridVisible: boolean;
    backgroundColor: string;
    canSaveName: boolean;
    canSavePassword: boolean;
    onGridChangeAction: (visible: boolean) => void;
    onColorChangeAction: (color: string) => void;
    onSaveNameAction: (name: string) => void;
    onCloseAction: () => void;
    onSavePasswordAction: (password: string) => void;
};

export function BoardAppearanceCard({
                                        roomCode,
                                        roomName,
                                        roomPassword,
                                        gridVisible,
                                        backgroundColor,
                                        canSaveName,
                                        canSavePassword,
                                        onGridChangeAction,
                                        onColorChangeAction,
                                        onSavePasswordAction,
                                        onSaveNameAction,
                                        onCloseAction,
                                    }: Props) {
    const [name, setName] = useState(roomName);
    const [password, setPassword] = useState(roomPassword);

    return <section className={styles.card} data-board-interactive aria-label="Настройки комнаты">
        <header><h2>Настройки комнаты</h2>
            <button type="button" onClick={onCloseAction} aria-label="Закрыть настройки">×</button>
        </header>
        <p>Комната <strong>{roomCode}</strong></p>
        <form onSubmit={(event) => {
            event.preventDefault();
            if (canSaveName) onSaveNameAction(name.trim());
        }}>
            <label className={styles.nameLabel}><span>Название комнаты</span><input type="text" maxLength={60}
                                                                                    value={name}
                                                                                    onChange={(event) => setName(event.target.value)}
                                                                                    placeholder="Название" /></label>
            <button type="submit" disabled={!canSaveName || name.trim() === roomName}>Сохранить</button>
        </form>
        <form onSubmit={(event) => {
            event.preventDefault();
            if (canSavePassword) {
                onSavePasswordAction(password.trim());
                setPassword("");
            }
        }}>
            <label className={styles.nameLabel}>
                <span>Пароль комнаты</span>
                <input type="password" maxLength={64} value={password}
                       onChange={(event) => setPassword(event.target.value)}
                       placeholder="12345687" />
            </label>
            <button type="submit" disabled={!canSavePassword}>Сохранить</button>
        </form>
        <label>
            <span>Показывать сетку</span>
            <input type="checkbox" checked={gridVisible}
                   onChange={(event) => onGridChangeAction(event.target.checked)} />
        </label>
        <label>
            <span>Цвет фона</span>
            <input type="color" value={backgroundColor} onChange={(event) => onColorChangeAction(event.target.value)} />
        </label>
    </section>;
}
