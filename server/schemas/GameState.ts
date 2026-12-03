import { Schema, type, MapSchema } from "@colyseus/schema";
import { TankState } from "./TankState";
import { ShellState } from "./ShellState";
import { SmokeState } from "./SmokeState";

export class GameState extends Schema {

    // Танки на карте
    @type({ map: TankState })
    tanks = new MapSchema<TankState>();

    // Активные снаряды
    @type({ map: ShellState })
    shells = new MapSchema<ShellState>();

    // Состояние завершения боя
    @type("boolean") battleFinished = false;

    // Идентификатор победившего танка
    @type("string") winnerTankId = "";

    //Состояние дымовой завесы
    @type({ map: SmokeState })
    smokeZones = new MapSchema<SmokeState>();
}