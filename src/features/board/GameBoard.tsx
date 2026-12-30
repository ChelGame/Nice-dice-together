"use client";

import {
    type CSSProperties,
    type PointerEvent as ReactPointerEvent,
    useCallback,
    useEffect,
    useRef,
    useState,
    type WheelEvent as ReactWheelEvent,
} from "react";
import type { DiceSelection, GameActor, RollRecord } from "@shared-types/game";
import { CharacterCard } from "@features/character/CharacterCard";
import { useCharacterSheet } from "@features/character/useCharacterSheet";
import { DicePanel } from "@features/dice/DicePanel";
import { CardCreationPanel } from "./cards/CardCreationPanel";
import { BoardAppearanceCard, useBoardAppearance } from "./cards/BoardAppearanceCard";
import { useLocalRoomName } from "@features/rooms/useLocalPreference";
import { MasterWorkspaceCard } from "./cards/MasterWorkspaceCard";
import { MobCard } from "./cards/MobCard";
import { NoteCard } from "./cards/NoteCard";
import { BESTIARY } from "./cards/bestiary/bestiary";
import { type BoardCard, CHARACTER_POCKET_ID, type CharacterBoardCard } from "./cards/cardTypes";
import type { PocketItem } from "./cards/BoardPocket";
import { CardDragPreview } from "./cards/CardDragPreview";
import { canPocketCard, validPocketId } from "./cards/pocketRules";
import { useBoardCards } from "./cards/useBoardCards";
import { SharedCharacterCard } from "./cards/SharedCharacterCard";
import { useSharedRoom } from "@features/rooms/useSharedRoom";
import { useLocalRoomSheet } from "@features/rooms/useLocalRoomSheet";
import styles from "./GameBoard.module.css";

type Props = {
    roomCode: string;
    remote: boolean;
    online: boolean;
    history: RollRecord[];
    onRoll: (selection: DiceSelection[], actor?: GameActor) => Promise<RollRecord | null>;
};

type Camera = { x: number; y: number; zoom: number };
type PanGesture = { pointerId: number; startX: number; startY: number; cameraX: number; cameraY: number };
type BoardCardGesture = {
    pointerId: number;
    cardId: string;
    startX: number;
    startY: number;
    cardX: number;
    cardY: number;
    fromPocket: boolean;
    moved: boolean
};
type BoardPosition = { x: number; y: number };

// CSS zoom remains sharp for card text; the 100× ceiling equals 10,000%.
const MIN_ZOOM = 0.01;
const MAX_ZOOM = 100;

function isBoardControl(target: EventTarget | null): boolean {
    return target instanceof Element && Boolean(target.closest("[data-board-interactive]"));
}

export function GameBoard({ roomCode, remote, online, history, onRoll }: Props) {
    const boardRef = useRef<HTMLDivElement>(null);
    const panGesture = useRef<PanGesture | null>(null);
    const boardCardGesture = useRef<BoardCardGesture | null>(null);
    const centeredOnJoin = useRef(false);
    const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, zoom: 1 });
    const [draggedBoardCard, setDraggedBoardCard] = useState<{ id: string; position: BoardPosition } | null>(null);
    const [dragPreview, setDragPreview] = useState<{
        x: number;
        y: number;
        pocketId?: string;
        fromPocket: boolean
    } | null>(null);
    const [panning, setPanning] = useState(false);
    const [appearanceOpen, setAppearanceOpen] = useState(false);
    const { gridVisible, setGridVisible, backgroundColor, setBackgroundColor } = useBoardAppearance(roomCode);
    const [localRoomName, setLocalRoomName] = useLocalRoomName(roomCode);

    const sharedRoom = useSharedRoom(roomCode, remote && online);
    const roomName = remote ? sharedRoom.roomName : localRoomName;
    const roomPassword = remote ? sharedRoom.roomPassword : "";

    const localSheet = useLocalRoomSheet(roomCode);
    const {
        character,
        updateField,
        updateAbility,
        updateSkill,
        addSkill,
        removeSkill,
        updateCoins,
        updateCoinBalances,
        updateCurrencyRate,
        updateInspiration,
        updateAvatar,
        applyCharacterImport,
    } = useCharacterSheet(remote ? sharedRoom.sheetSource : localSheet);
    const {
        cards,
        role,
        ownerId,
        changeRole,
        createCharacter,
        createNote,
        createMob,
        createMasterCard,
        updateCard,
        removeCard,
    } = useBoardCards(roomCode, remote ? sharedRoom.shared : undefined);
    const characterCard = cards.find((card): card is CharacterBoardCard => card.kind === "character" && card.id === CHARACTER_POCKET_ID);
    const allCards = cards;
    const cardOffset = draggedBoardCard?.id === CHARACTER_POCKET_ID ? draggedBoardCard.position : sharedRoom.drags[CHARACTER_POCKET_ID] ?? characterCard ?? {
        x: 0,
        y: 0,
    };

    // The local demonstration room follows the same one-character-per-player rule.
    useEffect(() => {
        if (remote || role !== "player" || characterCard) return;
        const frame = requestAnimationFrame(() => createCharacter(0, 0));
        return () => cancelAnimationFrame(frame);
    }, [remote, role, characterCard, createCharacter]);

    // Fit the initial shared scene once, so newly joined players can find the other sheets.
    useEffect(() => {
        if (!remote || !sharedRoom.ready || centeredOnJoin.current) return;
        const frame = requestAnimationFrame(() => {
            const rect = boardRef.current?.getBoundingClientRect();
            const visible = cards.filter((card) => !card.pocketedBy);
            if (!rect || !visible.length) return;
            const bounds = visible.reduce((result, card) => {
                const width = card.kind === "character" ? 520 : card.kind === "master" ? 360 : 350;
                const height = card.kind === "character" ? 720 : 360;
                return {
                    left: Math.min(result.left, card.x - width / 2),
                    right: Math.max(result.right, card.x + width / 2),
                    top: Math.min(result.top, card.y - height / 2),
                    bottom: Math.max(result.bottom, card.y + height / 2),
                };
            }, { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity });
            const zoom = Math.max(MIN_ZOOM, Math.min(1, (rect.width - 64) / (bounds.right - bounds.left), (rect.height - 64) / (bounds.bottom - bounds.top)));
            centeredOnJoin.current = true;
            setCamera({
                zoom,
                x: -(bounds.left + bounds.right) / 2 * zoom,
                y: -(bounds.top + bounds.bottom) / 2 * zoom,
            });
        });
        return () => cancelAnimationFrame(frame);
    }, [cards, remote, sharedRoom.ready]);

    // Spawn at the current view center, moving to the nearest free tile if a card already occupies it.
    const getSpawnPosition = () => {
        const center = { x: -camera.x / camera.zoom, y: -camera.y / camera.zoom };
        const placements = [
            { x: 0, y: 0 }, { x: 440, y: 0 }, { x: -440, y: 0 }, { x: 0, y: 470 }, { x: 0, y: -470 },
            { x: 440, y: 470 }, { x: -440, y: 470 }, { x: 440, y: -470 }, { x: -440, y: -470 },
        ];
        const occupied = [
            ...allCards.filter((card) => !card.pocketedBy).map((card) => ({
                x: card.x,
                y: card.y,
                width: card.kind === "character" ? 520 : card.kind === "master" ? 360 : card.kind === "mob" ? 350 : 320,
                height: card.kind === "character" ? 720 : card.kind === "master" ? 360 : card.kind === "mob" ? 300 : 190,
            })),
        ];
        const open = placements.find((placement) => occupied.every((item) =>
            Math.abs(center.x + placement.x - item.x) >= (item.width + 320) / 2 + 18 ||
            Math.abs(center.y + placement.y - item.y) >= (item.height + 200) / 2 + 18,
        )) ?? placements[placements.length - 1];
        return { x: center.x + open.x, y: center.y + open.y };
    };

    const spawnNote = () => {
        const position = getSpawnPosition();
        createNote(position.x, position.y, role === "gm" ? "Мастер" : character.name || "Персонаж", role === "gm" ? undefined : sharedRoom.players[sharedRoom.playerId]?.characterId ?? CHARACTER_POCKET_ID);
        setCamera((current) => ({ ...current, x: -position.x * current.zoom, y: -position.y * current.zoom }));
    };

    const spawnMasterCard = () => {
        const position = getSpawnPosition();
        createMasterCard(position.x, position.y);
        setCamera((current) => ({ ...current, x: -position.x * current.zoom, y: -position.y * current.zoom }));
    };

    const spawnMob = (templateId: string) => {
        const mob = BESTIARY.find((item) => item.id === templateId);
        if (!mob || role !== "gm") return;
        const position = getSpawnPosition();
        createMob(mob, position.x, position.y);
        setCamera((current) => ({ ...current, x: -position.x * current.zoom, y: -position.y * current.zoom }));
    };

    const beginPan = (event: ReactPointerEvent<HTMLDivElement>) => {
        if ((event.button !== 0 && event.button !== 1) || isBoardControl(event.target)) return;
        event.preventDefault();
        panGesture.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            cameraX: camera.x,
            cameraY: camera.y,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
        setPanning(true);
    };

    const movePan = (event: ReactPointerEvent<HTMLDivElement>) => {
        const gesture = panGesture.current;
        if (!gesture || gesture.pointerId !== event.pointerId) return;
        setCamera((current) => ({
            ...current,
            x: gesture.cameraX + event.clientX - gesture.startX,
            y: gesture.cameraY + event.clientY - gesture.startY,
        }));
    };

    const endPan = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (panGesture.current?.pointerId !== event.pointerId) return;
        panGesture.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
        setPanning(false);
    };

    const pocketAt = (x: number, y: number, card: BoardCard): string | undefined => {
        // Ignore the moving card, which otherwise covers the tab underneath it.
        const element = document.elementsFromPoint(x, y).find((item) => !item.closest("[data-board-dragging]"));
        const pocketId = element?.closest<HTMLElement>("[data-board-pocket]")?.dataset.boardPocket;
        return validPocketId(card, pocketId, allCards, role, ownerId);
    };

    const positionForDrag = (gesture: BoardCardGesture, x: number, y: number): BoardPosition => {
        const rect = boardRef.current?.getBoundingClientRect();
        if (gesture.fromPocket && rect) return {
            x: (x - rect.left - rect.width / 2 - camera.x) / camera.zoom,
            y: (y - rect.top - rect.height / 2 - camera.y) / camera.zoom,
        };
        return {
            x: gesture.cardX + (x - gesture.startX) / camera.zoom,
            y: gesture.cardY + (y - gesture.startY) / camera.zoom,
        };
    };

    const beginBoardCardDrag = (event: ReactPointerEvent<HTMLButtonElement>, cardId: string, fromPocket: boolean) => {
        if (event.button !== 0) return;
        const card = allCards.find((item) => item.id === cardId);
        if (!card || (fromPocket && !canPocketCard(card, role, ownerId)) || (card.kind === "note" && !canPocketCard(card, role, ownerId))) return;
        if (role !== "gm" && (card.kind === "mob" || card.kind === "master" || (card.kind === "character" && card.id !== CHARACTER_POCKET_ID))) return;
        event.preventDefault();
        event.stopPropagation();
        boardCardGesture.current = {
            pointerId: event.pointerId,
            cardId,
            startX: event.clientX,
            startY: event.clientY,
            cardX: card.x,
            cardY: card.y,
            fromPocket,
            moved: false,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
        setDraggedBoardCard({ id: cardId, position: { x: card.x, y: card.y } });
    };

    const moveBoardCardDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
        const gesture = boardCardGesture.current;
        if (!gesture || gesture.pointerId !== event.pointerId) return;
        if (!gesture.moved && Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) < 4) return;
        gesture.moved = true;
        const card = allCards.find((item) => item.id === gesture.cardId);
        if (!card) return;
        const position = positionForDrag(gesture, event.clientX, event.clientY);
        setDraggedBoardCard({
            id: gesture.cardId,
            position,
        });
        if (remote) sharedRoom.sendDrag(gesture.cardId, position);
        const rect = boardRef.current?.getBoundingClientRect();
        if (rect) {
            const pocketId = pocketAt(event.clientX, event.clientY, card);
            const width = pocketId ? 150 : card.kind === "character" ? 520 : card.kind === "master" ? 360 : card.kind === "mob" ? 350 : 320;
            const height = pocketId ? 42 : 180;
            setDragPreview({
                x: Math.max(0, Math.min(event.clientX - rect.left + 12, rect.width - width - 8)),
                y: Math.max(0, Math.min(event.clientY - rect.top + 12, rect.height - height - 8)),
                pocketId,
                fromPocket: gesture.fromPocket,
            });
        }
    };

    const endBoardCardDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
        const gesture = boardCardGesture.current;
        if (!gesture || gesture.pointerId !== event.pointerId) return;
        boardCardGesture.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
        event.stopPropagation();
        if (event.type !== "pointercancel" && gesture.moved) {
            const card = allCards.find((item) => item.id === gesture.cardId);
            if (card) {
                const pocketId = pocketAt(event.clientX, event.clientY, card);
                const position = positionForDrag(gesture, event.clientX, event.clientY);
                updateCard(card.id, pocketId ? { pocketedBy: pocketId } : { ...position, pocketedBy: undefined });
            }
        }
        setDraggedBoardCard(null);
        setDragPreview(null);
    };

    const zoomAround = useCallback((nextZoomValue: number, clientX?: number, clientY?: number) => {
        const board = boardRef.current;
        if (!board) return;
        const rect = board.getBoundingClientRect();
        const anchorX = clientX === undefined ? rect.width / 2 : clientX - rect.left;
        const anchorY = clientY === undefined ? rect.height / 2 : clientY - rect.top;
        const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoomValue));
        setCamera((current) => {
            const worldX = (anchorX - rect.width / 2 - current.x) / current.zoom;
            const worldY = (anchorY - rect.height / 2 - current.y) / current.zoom;
            return {
                x: anchorX - rect.width / 2 - worldX * nextZoom,
                y: anchorY - rect.height / 2 - worldY * nextZoom,
                zoom: nextZoom,
            };
        });
    }, []);

    const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
        if (isBoardControl(event.target)) return;
        event.preventDefault();
        zoomAround(camera.zoom * Math.exp(-event.deltaY * 0.0012), event.clientX, event.clientY);
    };

    const centerBoardContent = () => {
        const board = boardRef.current;
        if (!board) return;
        const windows = Array.from(board.querySelectorAll<HTMLElement>("[data-board-window]"));
        if (windows.length === 0) {
            setCamera({ x: 0, y: 0, zoom: 1 });
            return;
        }

        const rect = board.getBoundingClientRect();
        const bounds = windows.reduce((result, windowElement) => {
            const item = windowElement.getBoundingClientRect();
            return {
                left: Math.min(result.left, item.left),
                top: Math.min(result.top, item.top),
                right: Math.max(result.right, item.right),
                bottom: Math.max(result.bottom, item.bottom),
            };
        }, { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
        const boundsWidth = Math.max(1, bounds.right - bounds.left) / camera.zoom;
        const boundsHeight = Math.max(1, bounds.bottom - bounds.top) / camera.zoom;
        const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min((rect.width - 96) / boundsWidth, (rect.height - 96) / boundsHeight)));
        const worldCenterX = (bounds.left + bounds.right) / 2 - rect.left - rect.width / 2 - camera.x;
        const worldCenterY = (bounds.top + bounds.bottom) / 2 - rect.top - rect.height / 2 - camera.y;

        setCamera({
            x: -(worldCenterX / camera.zoom) * nextZoom,
            y: -(worldCenterY / camera.zoom) * nextZoom,
            zoom: nextZoom,
        });
    };

    const worldStyle = {
        transform: `translate3d(${camera.x}px, ${camera.y}px, 0)`,
    };
    const scaledWorldStyle = { zoom: camera.zoom, "--board-zoom": camera.zoom } as CSSProperties & {
        "--board-zoom": number
    };
    const gridStyle = {
        backgroundSize: `${28 * camera.zoom}px ${28 * camera.zoom}px`,
        backgroundPosition: `calc(50% ${camera.x >= 0 ? "+" : "-"} ${Math.abs(camera.x)}px) calc(50% ${camera.y >= 0 ? "+" : "-"} ${Math.abs(camera.y)}px)`,
    };
    const cardStyle = {
        "--card-dx": `${cardOffset.x}px`,
        "--card-dy": `${cardOffset.y}px`,
    } as CSSProperties & { "--card-dx": string; "--card-dy": string };

    const cardTitle = (card: BoardCard): string => {
        if (card.kind === "character") return (card.id === CHARACTER_POCKET_ID ? character.name : sharedRoom.players[card.playerId ?? ""]?.sheet.name) || "Персонаж";
        if (card.kind === "mob") return BESTIARY.find((mob) => mob.id === card.templateId)?.name ?? "Существо";
        return card.title || (card.kind === "note" ? "Заметка" : "Рабочий стол мастера");
    };
    const pocketItems = (pocketId: string): PocketItem[] => allCards
        .filter((card) => card.pocketedBy === pocketId)
        .filter((card) => role === "gm" || (card.kind === "note" && card.ownerId === ownerId))
        .map((card) => ({ id: card.id, kind: card.kind, title: cardTitle(card) }));
    const removeMasterCard = (id: string) => {
        const master = cards.find((card) => card.id === id);
        if (!master) return;
        // Return direct children to the board, keeping their own pockets intact.
        allCards.filter((card) => card.pocketedBy === id).forEach((item, index) => updateCard(item.id, {
            pocketedBy: undefined, x: master.x + 200 + index * 24, y: master.y + index * 24,
        }));
        removeCard(id);
    };
    const compactId = dragPreview?.pocketId && !dragPreview.fromPocket ? draggedBoardCard?.id : undefined;
    const previewCard = draggedBoardCard ? allCards.find((card) => card.id === draggedBoardCard.id) : undefined;
    const boardCardDragProps = {
        onDragStart: beginBoardCardDrag,
        onDragMove: moveBoardCardDrag,
        onDragEnd: endBoardCardDrag,
    };

    if (remote && !sharedRoom.ready) return <div className={styles.loading} role="status">Загрузка комнаты…</div>;

    return (
        <section className={styles.gameBoard} aria-label="Игровое поле">
            <div
                className={`${styles.viewport} ${panning ? styles.panning : ""}`}
                style={{ backgroundColor }}
                ref={boardRef}
                onPointerDown={beginPan}
                onPointerMove={movePan}
                onPointerUp={endPan}
                onPointerCancel={endPan}
                onWheel={handleWheel}
            >
                {gridVisible && <div className={styles.grid} style={gridStyle} aria-hidden="true" />}
                <div className={styles.world} style={worldStyle}>
                    <div className={styles.scaledWorld} style={scaledWorldStyle}>
                        {characterCard && !characterCard.pocketedBy && <CharacterCard
                            boardWindow
                            character={character}
                            onFieldChange={updateField}
                            onAbilityChange={updateAbility}
                            onSkillChange={updateSkill}
                            onSkillAdd={addSkill}
                            onSkillRemove={removeSkill}
                            onCoinsChange={updateCoins}
                            onCoinBalancesChange={updateCoinBalances}
                            onCurrencyRateChange={updateCurrencyRate}
                            onInspirationChange={updateInspiration}
                            onAvatarChange={updateAvatar}
                            onCharacterImport={applyCharacterImport}
                            onDragStart={(event) => beginBoardCardDrag(event, CHARACTER_POCKET_ID, false)}
                            onDragMove={moveBoardCardDrag}
                            onDragEnd={endBoardCardDrag}
                            dragging={draggedBoardCard?.id === CHARACTER_POCKET_ID}
                            compact={compactId === CHARACTER_POCKET_ID}
                            draggingId={draggedBoardCard?.id}
                            style={cardStyle}
                            pocketId={CHARACTER_POCKET_ID}
                            pocketItems={pocketItems(CHARACTER_POCKET_ID)}
                            onPocketDragStart={beginBoardCardDrag}
                            onPocketDragMove={moveBoardCardDrag}
                            onPocketDragEnd={endBoardCardDrag}
                        />}
                        {cards.map((card) => {
                            if (card.id === CHARACTER_POCKET_ID || card.pocketedBy) return null;
                            const position = draggedBoardCard?.id === card.id ? draggedBoardCard.position : sharedRoom.drags[card.id] ?? {
                                x: card.x,
                                y: card.y,
                            };
                            if (card.kind === "character") {
                                const sheet = sharedRoom.players[card.playerId ?? ""]?.sheet;
                                return sheet ?
                                    <SharedCharacterCard key={card.id} card={{ ...card, ...position }} sheet={sheet}
                                                         masterView={role === "gm"}
                                                         dragging={draggedBoardCard?.id === card.id}
                                                         compact={compactId === card.id}
                                                         draggingId={draggedBoardCard?.id}
                                                         pocketItems={pocketItems(card.id)} {...boardCardDragProps} /> : null;
                            }
                            if (card.kind === "note") {
                                return <NoteCard key={card.id} card={card} position={position}
                                                 isDragging={draggedBoardCard?.id === card.id}
                                                 compact={compactId === card.id} canEdit={card.ownerId === ownerId}
                                                 onChange={(patch) => updateCard(card.id, patch)}
                                                 onRemove={() => removeCard(card.id)} {...boardCardDragProps} />;
                            }
                            if (card.kind === "mob") {
                                return <MobCard key={card.id} id={card.id} templateId={card.templateId} x={position.x}
                                                y={position.y} isDragging={draggedBoardCard?.id === card.id}
                                                compact={compactId === card.id} canManage={role === "gm"}
                                                onRemove={() => removeCard(card.id)} {...boardCardDragProps} />;
                            }
                            return role === "gm" ?
                                <MasterWorkspaceCard key={card.id} card={{ ...card, x: position.x, y: position.y }}
                                                     isDragging={draggedBoardCard?.id === card.id}
                                                     compact={compactId === card.id} draggingId={draggedBoardCard?.id}
                                                     pocketItems={pocketItems(card.id)}
                                                     onChange={(patch) => updateCard(card.id, patch)}
                                                     onRemove={() => removeMasterCard(card.id)} {...boardCardDragProps} /> : null;
                        })}
                    </div>
                </div>
                {dragPreview && previewCard && (dragPreview.pocketId || dragPreview.fromPocket) && (
                    <CardDragPreview card={previewCard} title={cardTitle(previewCard)}
                                     character={previewCard.kind === "character" ? sharedRoom.players[previewCard.playerId ?? ""]?.sheet ?? character : character}
                                     compact={Boolean(dragPreview.pocketId)} x={dragPreview.x} y={dragPreview.y} />
                )}

                <div className={styles.zoomControls} data-board-interactive aria-label="Масштаб игрового поля">
                    {role === "player" && <input className={styles.personalColor} type="color" value={backgroundColor}
                                                 onChange={(event) => setBackgroundColor(event.target.value)}
                                                 aria-label="Личный цвет фона" title="Личный цвет фона" />}
                    <button type="button" onClick={() => zoomAround(camera.zoom / 1.2)} aria-label="Отдалить поле">−
                    </button>
                    <span>{Math.round(camera.zoom * 100)}%</span>
                    <button type="button" onClick={() => zoomAround(camera.zoom * 1.2)} aria-label="Приблизить поле">+
                    </button>
                    <button className={styles.resetZoom} type="button" onClick={centerBoardContent}
                            aria-label="Центрировать карточки поля">Центр
                    </button>
                    <button className={styles.oneToOne} type="button" onClick={() => zoomAround(1)}
                            aria-label="Установить масштаб 100 процентов">1:1
                    </button>
                </div>
                <p className={`${styles.boardHint} ui-hint`} aria-hidden="true">Тяни поле для перемещения · карточку —
                    за верхнюю ручку</p>
                <CardCreationPanel role={role} onRoleChange={(next) => {
                    setAppearanceOpen(false);
                    changeRole(next);
                }} onCreateNote={spawnNote} onCreateMasterCard={spawnMasterCard} onCreateMob={spawnMob}
                                   onOpenAppearance={() => setAppearanceOpen(true)} />
                {appearanceOpen && role === "gm" &&
                    <BoardAppearanceCard roomCode={roomCode} roomName={roomName} roomPassword={roomPassword}
                                         gridVisible={gridVisible} backgroundColor={backgroundColor}
                                         canSaveName={!remote || online} canSavePassword={!remote || online}
                                         onGridChangeAction={setGridVisible} onColorChangeAction={setBackgroundColor}
                                         onCloseAction={() => setAppearanceOpen(false)}
                                         onSaveNameAction={remote ? sharedRoom.saveRoomName : setLocalRoomName}
                                         onSavePasswordAction={remote ? sharedRoom.saveRoomPassword : () => {
                                         }} />}
                <DicePanel roomCode={roomCode} history={history} onRoll={(selection) => {
                    const actor: GameActor = role === "gm" ? { name: "Мастер" } : {
                        name: character.name || "Персонаж",
                        characterId: sharedRoom.players[sharedRoom.playerId]?.characterId ?? CHARACTER_POCKET_ID,
                    };
                    return onRoll(selection, actor);
                }} />
            </div>
        </section>
    );
}
