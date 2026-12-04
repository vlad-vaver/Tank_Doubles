import { Client, Room } from "colyseus.js";
import type { AbilityId } from "../../shared/abilityConfig";

// Состояние танка на клиенте
export interface TankState {
    x: number;
    z: number;
    hullRotation: number;
    turretRotation: number;
    gunElevation: number;
    speed: number;
    reloadRemaining: number;
    hp: number;
}

// Сетевое состояние отдельной способности
export interface NetworkAbilityState {
    cooldownRemaining: number;
    activeRemaining: number;
}

// Событие активации способности
export interface AbilityActivated {
    abilityId: AbilityId;
    x: number;
    z: number;
}

// Сетевое состояние танка с боевыми параметрами
export interface NetworkTankState extends TankState {
    reloadRemaining: number;
    reloadSequence: string;
    reloadProgress: number;
    reloadAttemptId: number;
    reloadErrors: number;
    hp: number;
    abilities: Map<string, NetworkAbilityState>;
    selectedAbility: string;
    abilityProgress: number;
    abilityErrors: number;
    abilityAttemptId: number;
}

// Состояние снаряда на клиенте
export interface ShellState {
    x: number;
    y: number;
    z: number;
    ownerTankId: string;
}

export interface ShellHit {
    x: number;
    y: number;
    z: number;
}

export interface SpottedTank {
    tankId: string;
    x: number;
    z: number;
}

export interface SmokeState {
    x: number;
    z: number;
    radius: number;
    remainingTime: number;
}

export interface ShotFired {
    tankId: string;
}

// Сетевое состояние участника комнаты
export interface NetworkPlayerState {
    playerName: string;
    tankId: string;
    role: string;
    isReady: boolean;
    isHost: boolean;
}

// Сетевое состояние внутреннего лобби
export interface NetworkLobbyState {
    roomName: string;
    players: Map<string, NetworkPlayerState>;
    battleStarted: boolean;
}

// Состояние игрового матча
interface GameState extends NetworkLobbyState {
    tanks: Map<string, NetworkTankState>;
    shells: Map<string, ShellState>;
    battleFinished: boolean;
    winnerTankId: string;
    smokeZones: Map<string, SmokeState>;
}

const client = new Client(`ws://${window.location.hostname}:2567`);

// Получаем список доступных игровых комнат
export async function getAvailableRooms() {
    return await client.getAvailableRooms("tank_room");
}

// Способ подключения к игровой комнате
export type RoomConnectionOptions =
    | { mode: "create"; roomName: string }
    | { mode: "join"; roomId: string };

export async function connectToRoom(
    playerName: string,
    options: RoomConnectionOptions,
    onTankUpdated: (tank: NetworkTankState, tankId: string) => void,
    onShellsUpdated: (shells: Map<string, ShellState>) => void,
    onBattleResult: (winnerTankId: string, battleFinished: boolean) => void,
    onSpottedTanksUpdated: (tanks: SpottedTank[]) => void,
    onShellHit: (hit: ShellHit) => void,
    onTankDestroyed: (position: ShellHit) => void,
    onAbilityActivated: (event: AbilityActivated) => void,
    onSmokeZonesUpdated: (zones: Map<string, SmokeState>) => void,
    onShotFired: (event: ShotFired) => void,
    onLobbyUpdated: (
        state: NetworkLobbyState,
        sessionId: string
    ) => void
): Promise<Room> {

    // Создаём новую игровую комнату
    // Создаём комнату или подключаемся к существующей
    const room = options.mode === "create"
        ? await client.create<GameState>(
            "tank_room",
            {
                playerName,
                roomName: options.roomName
            }
        )
        : await client.joinById<GameState>(
            options.roomId,
            { playerName }
        );

    console.log("Connected to room:", room.id);
    console.log("Session ID:", room.sessionId);

    // Получаем состояние всех танков
    room.onStateChange((state) => {
        // Передаём актуальное состояние внутреннего лобби
        onLobbyUpdated(state, room.sessionId);
        state.tanks.forEach((tank, tankId) => {
            onTankUpdated(tank, tankId);
        });

        // Передаём актуальный список снарядов
        onShellsUpdated(state.shells);
        // Передаём актуальные дымовые зоны
        onSmokeZonesUpdated(state.smokeZones);
        // Передаём результат завершённого боя
        onBattleResult(state.winnerTankId, state.battleFinished);
    });

    // Получаем обнаруженные позиции противников
    room.onMessage("spottedTanks", (tanks: SpottedTank[]) => {
        onSpottedTanksUpdated(tanks);
    });

    // Получаем событие попадания снаряда
    room.onMessage("shellHit", (hit: ShellHit) => {
        onShellHit(hit);
    });

    // Получаем событие уничтожения танка
    room.onMessage("tankDestroyed", (position: ShellHit) => {
        onTankDestroyed(position);
    });

    // Получаем событие активации способности
    room.onMessage("abilityActivated", (event: AbilityActivated) => {
        onAbilityActivated(event);
    });

    // Получаем подтверждение выстрела
    room.onMessage("shotFired", (event: ShotFired) => {
        onShotFired(event);
    });

    return room;
}