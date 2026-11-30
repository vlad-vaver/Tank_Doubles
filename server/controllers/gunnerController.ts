import { TankState } from "../schemas/TankState";

// Команды наводчика
export interface GunnerInput {
    targetRotation: number;
    targetElevation: number;
}

// Параметры наведения
const rotationSpeed = 45 * Math.PI / 180;
const elevationSpeed = 20 * Math.PI / 180;
const minElevation = -10 * Math.PI / 180;
const maxElevation = 20 * Math.PI / 180;

// Плавное приближение к целевому значению
function moveTowards(
    current: number,
    target: number,
    maxChange: number
): number {
    const difference = target - current;

    return current + Math.sign(difference) *
        Math.min(Math.abs(difference), maxChange);
}

// Расчёт поворота башни и орудия
export function updateGunner(
    tank: TankState,
    input: GunnerInput,
    deltaTime: number
): void {

    // Определяем кратчайший угол поворота башни
    const difference =
        input.targetRotation -
        tank.hullRotation -
        tank.turretRotation;

    const shortestAngle = Math.atan2(
        Math.sin(difference),
        Math.cos(difference)
    );

    tank.turretRotation += moveTowards(
        0,
        shortestAngle,
        rotationSpeed * deltaTime
    );

    // Ограничиваем угол вертикального наведения
    const targetElevation = Math.max(
        minElevation,
        Math.min(maxElevation, input.targetElevation)
    );

    tank.gunElevation = moveTowards(
        tank.gunElevation,
        targetElevation,
        elevationSpeed * deltaTime
    );
}