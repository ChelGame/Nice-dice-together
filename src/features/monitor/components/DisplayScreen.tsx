"use client";

import type { ActiveRoom, RoomSession } from "@shared-types/game";
import type { DiceSelection, GameActor, RollRecord } from "@shared-types/game";
import { GameBoard } from "@features/board/GameBoard";

type Props = {
    isOn: boolean;
    session: RoomSession;
    activeRoom: ActiveRoom | null;
    history: RollRecord[];
    onRoll: (selection: DiceSelection[], actor?: GameActor) => Promise<RollRecord | null>;
    onPasswordSubmit: (password: string) => void;
};

export function DisplayScreen({ isOn, session, activeRoom, history, onRoll, onPasswordSubmit }: Props) {
    let message = "NO SIGNAL";
    if (session.kind === "connecting") message = "ПОИСК КОМНАТЫ";
    if (session.kind === "no-signal" && session.reason === "unavailable") message = "НЕТ СОЕДИНЕНИЯ";
    if (session.kind === "no-signal" && session.reason === "not-found") message = "NO SIGNAL";
    if (session.kind === "remote" && session.connection === "offline") message = "НЕТ СОЕДИНЕНИЯ";

    return (
        <section className="display-area" aria-label="Экран монитора">
            <div className="screen-frame">
                <div className={`display-screen${isOn ? " is-on" : ""}`}>
                    <div className={`display-content${isOn ? "" : " is-hidden"}`}>
                        {session.kind === "password-required" ? (
                            <form className="password-gate" onSubmit={(event) => {
                                event.preventDefault();
                                const form = event.currentTarget;
                                const input = form.elements.namedItem("room-password");
                                if (input instanceof HTMLInputElement && /^\d{4}$/.test(input.value)) onPasswordSubmit(input.value);
                            }}>
                                <strong>ВВЕДИТЕ ПАРОЛЬ</strong>
                                <input name="room-password" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoFocus aria-label="Пароль комнаты" />
                                <button type="submit">ВОЙТИ</button>
                            </form>
                        ) : activeRoom ? (
                            <GameBoard key={activeRoom.code} roomCode={activeRoom.code} remote={activeRoom.kind === "remote"} online={activeRoom.kind === "remote" && activeRoom.connection === "online"} history={history} onRoll={onRoll} />
                        ) : (
                            <div className={`display-message${session.kind === "connecting" ? " is-searching" : ""}`} aria-live="polite">
                                <strong>{message}</strong>
                                {session.kind === "connecting" && <span className="signal-loader" aria-hidden="true"><i /><i /><i /><i /><i /></span>}
                            </div>
                        )}
                    </div>
                    <span className="display-glint display-glint-top" aria-hidden="true" />
                    <span className="display-glint display-glint-bottom" aria-hidden="true" />
                </div>
            </div>
        </section>
    );
}
