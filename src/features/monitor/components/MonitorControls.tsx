type Props = {
    isOn: boolean;
    theme: string;
    themeName: string;
    message: string;
    onPower: () => void;
    onCheckSignal: () => void;
    onCycleTheme: () => void;
};

export function MonitorControls({ isOn, theme, themeName, message, onPower, onCheckSignal, onCycleTheme }: Props) {
    return (
        <footer className="control-panel" aria-label="Управление экраном">
            <div className="room-message-display" role="status" aria-live="polite">{message}</div>
            <div className="control-group">
                <button className="control-button" type="button" onClick={onCheckSignal} aria-label="Проверить сигнал">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9a13 13 0 0 1 18 0M6.5 12.5a8 8 0 0 1 11 0M10 16a3 3 0 0 1 4 0" /><circle cx="12" cy="20" r="1" /></svg>
                </button>
                <span>СИГНАЛ</span>
            </div>
            <div className="control-group">
                <button className="control-button" type="button" onClick={onCycleTheme} aria-label={`Сменить тему экрана. Сейчас ${themeName}`}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.5" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
                </button>
                <span>ТЕМА</span>
            </div>
            <div className="control-group control-power">
                <div className="power-button-row">
                    <button className="control-button" type="button" onClick={onPower} aria-label={isOn ? "Выключить экран" : "Включить экран"}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v9m-6.2-5a8 8 0 1 0 12.4 0" /></svg>
                    </button>
                    <i className={`power-led${isOn ? " is-on" : ""}`} aria-label={isOn ? "Экран включён" : "Экран выключен"} />
                </div>
                <span>ПИТАНИЕ</span>
            </div>
            <span className="visually-hidden" aria-live="polite">Тема {theme}</span>
        </footer>
    );
}
