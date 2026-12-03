import { Schema, type } from "@colyseus/schema";

export class AbilityState extends Schema {

    // Оставшееся время кулдауна
    @type("number") cooldownRemaining = 0;

    // Оставшееся время действия способности
    @type("number") activeRemaining = 0;
}