import { Schema, type, MapSchema } from "@colyseus/schema";
import { TankState } from "./TankState";

// Общее состояние игрового матча
export class GameState extends Schema {

    // Коллекция танков в комнате
    @type({ map: TankState })
    tanks = new MapSchema<TankState>();
}