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

// Состояние игрового матча
interface GameState {
    tanks: Map<string, NetworkTankState>;
    shells: Map<string, ShellState>;
    battleFinished: boolean;
    winnerTankId: string;
    smokeZones: Map<string, SmokeState>;
}

const client = new Client(`ws://${window.location.hostname}:2567`);

export async function connectToRoom(
    onRoleAssigned: (role: string) => void,
    onTankUpdated: (tank: NetworkTankState, tankId: string) => void,
    onTankAssigned: (tankId: string) => void,
    onShellsUpdated: (shells: Map<string, ShellState>) => void,
    onBattleResult: (winnerTankId: string, battleFinished: boolean) => void,
    onSpottedTanksUpdated: (tanks: SpottedTank[]) => void,
    onShellHit: (hit: ShellHit) => void,
    onTankDestroyed: (position: ShellHit) => void,
    onAbilityActivated: (event: AbilityActivated) => void,
    onSmokeZonesUpdated: (zones: Map<string, SmokeState>) => void,
    onShotFired: (event: ShotFired) => void
): Promise<Room> {

    const room = await client.joinOrCreate<GameState>("tank_room");

    console.log("Connected to room:", room.id);
    console.log("Session ID:", room.sessionId);

    // Получаем назначенную роль
    room.onMessage("role", (role: string) => {
        console.log("Assigned role:", role);
        onRoleAssigned(role);
    });

    // Получаем идентификатор своего танка
    room.onMessage("tankId", (tankId: string) => {
        console.log("Assigned tank:", tankId);
        onTankAssigned(tankId);
    });

    // Получаем состояние всех танков
    room.onStateChange((state) => {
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

    room.send("requestRole");

    return room;
}