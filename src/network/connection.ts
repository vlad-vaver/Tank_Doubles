import { Client, Room } from "colyseus.js";

// Состояние танка на клиенте
export interface TankState {
    x: number;
    z: number;
    hullRotation: number;
    turretRotation: number;
    gunElevation: number;
    speed: number;
}

// Состояние игрового матча
interface GameState {
    tanks: Map<string, TankState>;
}

const client = new Client("ws://127.0.0.1:2567");

export async function connectToRoom(
    onRoleAssigned: (role: string) => void,
    onTankUpdated: (tank: TankState, tankId: string) => void,
    onTankAssigned: (tankId: string) => void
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
    });

    room.send("requestRole");

    return room;
}