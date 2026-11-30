import { Schema, type } from "@colyseus/schema";

export class ShellState extends Schema {

    // Положение снаряда
    @type("number") x = 0;
    @type("number") y = 0;
    @type("number") z = 0;

    // Направление полёта
    @type("number") directionX = 0;
    @type("number") directionY = 0;
    @type("number") directionZ = 0;

    // Танк, выпустивший снаряд
    @type("string") ownerTankId = "";
}