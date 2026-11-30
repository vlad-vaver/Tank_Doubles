import { Schema, type } from "@colyseus/schema";

// Синхронизируемое состояние танка
export class TankState extends Schema {

    // Положение на карте
    @type("number") x = 0;
    @type("number") z = 0;

    // Углы поворота корпуса, башни и орудия
    @type("number") hullRotation = 0;
    @type("number") turretRotation = 0;
    @type("number") gunElevation = 0;

    // Текущая скорость
    @type("number") speed = 0;
}