import { Schema, type } from "@colyseus/schema";

export class PlayerState extends Schema {

    // Имя игрока
    @type("string") playerName = "";

    // Выбранный экипаж
    @type("string") tankId = "";

    // Выбранная роль
    @type("string") role = "";

    // Готовность к бою
    @type("boolean") isReady = false;

    // Статус хоста
    @type("boolean") isHost = false;
}