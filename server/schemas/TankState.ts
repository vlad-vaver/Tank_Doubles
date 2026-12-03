import { Schema, type, MapSchema } from "@colyseus/schema";
import { AbilityState } from "./AbilityState";
import { ABILITIES } from "../../shared/abilityConfig";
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

    // Флаг перезарядки для совместимости с клиентом
    @type("number") reloadRemaining = 0;
    // Комбинация и прогресс ручной перезарядки
    @type("string") reloadSequence = "";
    @type("number") reloadProgress = 0;
    @type("number") reloadAttemptId = 0;
    @type("number") reloadErrors = 0;

    // Состояния способностей танка
    @type({ map: AbilityState })
    abilities = new MapSchema<AbilityState>();

    // Текущая комбинация наводчика
    @type("string") selectedAbility = "";
    @type("number") abilityProgress = 0;
    @type("number") abilityErrors = 0;
    @type("number") abilityAttemptId = 0;

    // Текущая прочность танка
    @type("number") hp = TANK_MAX_HP;

    constructor() {
        super();

        // Инициализируем все доступные способности
        for (const id of Object.keys(ABILITIES)) {
            this.abilities.set(id, new AbilityState());
        }
    }
}
