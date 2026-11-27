import { Scene, Vector3 } from "@babylonjs/core";
import { Tank } from "../entities/tank";

// Подключаем управление водителем
export function setupDriverController(
    scene: Scene,
    tank: Tank
): void {

    // Храним состояние клавиш
    const keys = new Set<string>();

    window.addEventListener("keydown", (event) => {
        keys.add(event.code);
    });

    window.addEventListener("keyup", (event) => {
        keys.delete(event.code);
    });

    // Сбрасываем ввод при потере фокуса
    window.addEventListener("blur", () => {
        keys.clear();
    });

    // Максимальная скорость в метрах в секунду
    const forwardSpeed = 40 / 3.6;
    const reverseSpeed = 15 / 3.6;

    // Скорость поворота корпуса
    const rotationSpeed = 35 * Math.PI / 180;

    // Параметры разгона и торможения
    const acceleration = 3;
    const braking = 15;

    // Текущая скорость танка
    let currentSpeed = 0;

    // Обновляем движение каждый кадр
    scene.onBeforeRenderObservable.add(() => {
        const deltaTime = scene.getEngine().getDeltaTime() / 1000;

        // Поворачиваем корпус танка
        let rotation = 0;

        if (keys.has("KeyA")) {
            rotation -= rotationSpeed;
        }

        if (keys.has("KeyD")) {
            rotation += rotationSpeed;
        }

        tank.root.rotation.y += rotation * deltaTime;

        // Определяем целевую скорость
        let targetSpeed = 0;

        if (keys.has("KeyW") && !keys.has("KeyS")) {
            targetSpeed = forwardSpeed;
        }

        if (keys.has("KeyS") && !keys.has("KeyW")) {
            targetSpeed = -reverseSpeed;
        }

        // Выбираем интенсивность изменения скорости
        const rate =
            Math.abs(targetSpeed) < Math.abs(currentSpeed) ||
            currentSpeed * targetSpeed < 0
                ? braking
                : acceleration;

        // Плавно изменяем текущую скорость
        const speedDifference = targetSpeed - currentSpeed;
        const maxChange = rate * deltaTime;

        currentSpeed += Math.sign(speedDifference) *
            Math.min(Math.abs(speedDifference), maxChange);

        // Перемещаем танк вдоль направления корпуса
        const direction = tank.root.getDirection(Vector3.Forward());

        tank.root.position.addInPlace(
            direction.scale(currentSpeed * deltaTime)
        );
    });
}