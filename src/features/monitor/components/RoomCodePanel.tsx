"use client";

import type { FormEvent } from "react";

type Props = {
    digits: string[];
    onDigitChange: (index: number, value: string) => void;
    onStep: (index: number, amount: number) => void;
    onConnect: (code: string) => void;
    onRandom: () => void;
};

export function RoomCodePanel({ digits, onDigitChange, onStep, onConnect, onRandom }: Props) {
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onConnect(digits.join(""));
    }

    return (
        <aside className="room-panel" aria-label="Код комнаты">
            <h2>КОД КОМНАТЫ</h2>
            <form className="room-form" noValidate onSubmit={submit}>
                <div className="room-digits">
                    {digits.map((digit, index) => (
                        <div className="digit-control" key={index}>
                            <input
                                aria-label={`Цифра ${index + 1} кода комнаты`}
                                autoComplete="off"
                                inputMode="numeric"
                                maxLength={1}
                                pattern="[0-9]"
                                value={digit}
                                onFocus={(event) => event.currentTarget.select()}
                                onChange={(event) => onDigitChange(index, event.target.value)}
                            />
                            <button className="digit-step" type="button" aria-label={`Увеличить цифру ${index + 1}`} onClick={() => onStep(index, 1)}>
                                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 14 6-6 6 6" /></svg>
                            </button>
                            <button className="digit-step" type="button" aria-label={`Уменьшить цифру ${index + 1}`} onClick={() => onStep(index, -1)}>
                                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 10 6 6 6-6" /></svg>
                            </button>
                        </div>
                    ))}
                </div>
                <button className="connect-button" type="submit" aria-label="Подключиться к комнате">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6" /></svg>
                </button>
                <button className="random-room-button" type="button" onClick={onRandom} aria-label="Выбрать случайную свободную комнату" title="Случайная свободная комната">⚄ <span>Случайная</span></button>
            </form>
        </aside>
    );
}
