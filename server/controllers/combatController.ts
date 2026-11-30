import { TankState } from "../schemas/TankState";
import { ShellState } from "../schemas/ShellState";
import { SHELL_SPEED } from "../../shared/combatConfig";

// Создаём снаряд у конца ствола
export function createShell(
    tank: TankState,
    tankId: string
): ShellState {

    const shell = new ShellState();

    // Абсолютный угол поворота башни
    const rotation = tank.hullRotation + tank.turretRotation;
    const elevation = tank.gunElevation;

    // Направление полёта
    shell.directionX = Math.sin(rotation) * Math.cos(elevation);
    shell.directionY = Math.sin(elevation);
    shell.directionZ = Math.cos(rotation) * Math.cos(elevation);

    // Положение основания орудия
    const gunBaseX = tank.x + Math.sin(rotation) * 1.4;
    const gunBaseY = 2;
    const gunBaseZ = tank.z + Math.cos(rotation) * 1.4;

    // Положение конца ствола
    const barrelLength = 3;

    shell.x = gunBaseX + shell.directionX * barrelLength;
    shell.y = gunBaseY + shell.directionY * barrelLength;
    shell.z = gunBaseZ + shell.directionZ * barrelLength;

    shell.ownerTankId = tankId;

    return shell;
}

// Перемещаем снаряд по направлению полёта
export function updateShell(
    shell: ShellState,
    deltaTime: number
): void {

    const distance = SHELL_SPEED * deltaTime;

    shell.x += shell.directionX * distance;
    shell.y += shell.directionY * distance;
    shell.z += shell.directionZ * distance;
}