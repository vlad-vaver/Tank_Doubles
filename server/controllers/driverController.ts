import { TankState } from "../schemas/TankState";

// Команды водителя
export interface DriverInput {
    forward: boolean;
    backward: boolean;
    left: boolean;
    right: boolean;
}

// Параметры движения танка
const forwardSpeed = 40 / 3.6;
const reverseSpeed = 15 / 3.6;
const rotationSpeed = 35 * Math.PI / 180;
const acceleration = 3;
const braking = 15;

// Расчёт движения корпуса
export function updateDriver(
    tank: TankState,
    input: DriverInput,
    deltaTime: number
): void {

    // Поворот корпуса
    let rotation = 0;

    if (input.left) rotation -= rotationSpeed;
    if (input.right) rotation += rotationSpeed;

    tank.hullRotation += rotation * deltaTime;

    // Определяем целевую скорость
    let targetSpeed = 0;

    if (input.forward && !input.backward) {
        targetSpeed = forwardSpeed;
    }

    if (input.backward && !input.forward) {
        targetSpeed = -reverseSpeed;
    }

    // Плавное ускорение и торможение
    const rate =
        Math.abs(targetSpeed) < Math.abs(tank.speed) ||
        tank.speed * targetSpeed < 0
            ? braking
            : acceleration;

    const difference = targetSpeed - tank.speed;
    const maxChange = rate * deltaTime;

    tank.speed += Math.sign(difference) *
        Math.min(Math.abs(difference), maxChange);

    // Перемещение танка
    tank.x += Math.sin(tank.hullRotation) *
        tank.speed * deltaTime;

    tank.z += Math.cos(tank.hullRotation) *
        tank.speed * deltaTime;
}