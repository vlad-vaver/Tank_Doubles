import { TankState } from "../schemas/TankState";
import { ABILITIES, AbilityId } from "../../shared/abilityConfig";

// Выбираем способность для активации
export function selectAbility(
    tank: TankState,
    abilityId: AbilityId
): boolean {

    const ability = tank.abilities.get(abilityId);

    if (!ability || tank.hp <= 0) return false;
    if (ability.cooldownRemaining > 0) return false;
    if (ability.activeRemaining > 0) return false;
    if (tank.selectedAbility === abilityId) return false;

    tank.selectedAbility = abilityId;
    tank.abilityProgress = 0;
    tank.abilityErrors = 0;
    tank.abilityAttemptId++;

    return true;
}

// Отменяем ввод комбинации
export function cancelAbility(tank: TankState): void {

    tank.selectedAbility = "";
    tank.abilityProgress = 0;
    tank.abilityErrors = 0;
    tank.abilityAttemptId++;
}

// Проверяем введённую цифру
export function processAbilityInput(
    tank: TankState,
    key: number,
    attemptId: number
): AbilityId | null {

    if (tank.hp <= 0 || !tank.selectedAbility) return null;
    if (attemptId !== tank.abilityAttemptId) return null;
    if (!Number.isInteger(key) || key < 0 || key > 9) return null;

    const abilityId = tank.selectedAbility as AbilityId;
    const config = ABILITIES[abilityId];
    const ability = tank.abilities.get(abilityId);

    if (!config || !ability) return null;
    if (ability.cooldownRemaining > 0) return null;
    if (ability.activeRemaining > 0) return null;

    // Сбрасываем прогресс при ошибке
    if (String(key) !== config.sequence[tank.abilityProgress]) {
        tank.abilityProgress = 0;
        tank.abilityErrors++;
        return null;
    }

    tank.abilityProgress++;

    if (tank.abilityProgress < config.sequence.length) {
        return null;
    }

    // Активируем способность
    ability.cooldownRemaining = config.cooldown;
    ability.activeRemaining = config.duration;

    cancelAbility(tank);

    return abilityId;
}

// Обновляем таймеры способностей
export function updateAbilities(
    tank: TankState,
    dt: number
): void {

    tank.abilities.forEach(ability => {

        ability.cooldownRemaining = Math.max(
            0,
            ability.cooldownRemaining - dt
        );

        ability.activeRemaining = Math.max(
            0,
            ability.activeRemaining - dt
        );
    });
}

// Сбрасываем способности при перезапуске боя
export function resetAbilities(tank: TankState): void {

    cancelAbility(tank);

    tank.abilities.forEach(ability => {
        ability.cooldownRemaining = 0;
        ability.activeRemaining = 0;
    });
}