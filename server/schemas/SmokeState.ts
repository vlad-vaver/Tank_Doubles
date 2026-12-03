import { Schema, type } from "@colyseus/schema";

// Сетевое состояние дымовой зоны
export class SmokeState extends Schema {

    @type("number") x = 0;
    @type("number") z = 0;
    @type("number") radius = 0;
    @type("number") remainingTime = 0;
}