import { Schema, type } from "@colyseus/schema";
import { TANK_MAX_HP } from "../../shared/combatConfig";

export class TankState extends Schema {

    // Положение корпуса
    @type("number") x = 0;
    @type("number") z = 0;
    @type("number") hullRotation = 0;

    // Положение башни и орудия
    @type("number") turretRotation = 0;
    @type("number") gunElevation = 0;

    // Скорость движения
    @type("number") speed = 0;

    // Оставшееся время перезарядки
    @type("number") reloadRemaining = 0;
    // Текущая прочность танка
    @type("number") hp = TANK_MAX_HP;
}