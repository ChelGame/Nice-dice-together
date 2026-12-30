export function MonitorHeader({ roomName }: { roomName: string }) {
    return (
        <header className="brand-header">
            {roomName.trim() ? <h1 className="brand-lockup room-brand-title" title={roomName}>{roomName}</h1> : <h1 className="brand-lockup">
                <span>NICE DICE TOGETHER</span>
                <svg className="brand-d20" viewBox="0 0 68 72" aria-hidden="true">
                    <path className="d20-face d20-face-back" d="M28 3 49 8 63 24 66 44 54 61 33 70 12 63 2 45 5 24 14 10Z" />
                    <path className="d20-face d20-face-top" d="m14 10 14-7 4 21-9 10L5 24Z" />
                    <path className="d20-face d20-face-right" d="m28 3 21 5 14 16-18 5-13-5Z" />
                    <path className="d20-face d20-face-front" d="m23 34 9-10 13 5 9 18-16 13-17-9Z" />
                    <path className="d20-face d20-face-left" d="m5 24 18 10-3 17-8 12L2 45Z" />
                    <path className="d20-face d20-face-bottom" d="m20 51 18 9 16-13 8-3-8 17-21 9-21-7Z" />
                    <path className="d20-edges" d="m28 3 4 21m17-16L45 29M14 10l9 24m40-10-18 5m-22 5 22-5m-22 5-3 17m25-22 9 18M20 51l18 9m0 0 16-13" />
                    <text x="38" y="45" textAnchor="middle">20</text>
                    <text className="d20-side-number" x="19" y="24" textAnchor="middle">12</text>
                    <text className="d20-side-number" x="9" y="47" textAnchor="middle">19</text>
                </svg>
            </h1>}
        </header>
    );
}
