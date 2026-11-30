import { Client, Room } from "colyseus.js";

// Состояние танка на клиенте
interface TankState {
    x: number;
    z: number;
    hullRotation: number;
    turretRotation: number;
    gunElevation: number;
    speed: number;
    toJSON(): object;
}

// Состояние игрового матча
interface GameState {
    tanks: Map<string, TankState>;
}

const client = new Client("ws://127.0.0.1:2567");

export async function connectToRoom(
    onRoleAssigned: (role: string) => void,
    onTankUpdated: (tank: TankState) => void
): Promise<Room> {

    const room = await client.joinOrCreate<GameState>("tank_room");

    console.log("Connected to room:", room.id);
    console.log("Session ID:", room.sessionId);

    // Получаем назначенную сервером роль
    room.onMessage("role", (role: string) => {
        console.log("Assigned role:", role);
        onRoleAssigned(role);
    });

// Передаём состояние танка в игровую сцену
room.onStateChange((state) => {
    const tank = state.tanks.get("tank_1");

    if (tank) {
        onTankUpdated(tank);
    }
});

    room.send("requestRole");

    return room;
}