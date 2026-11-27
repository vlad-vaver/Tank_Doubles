import { Scene } from "@babylonjs/core";
import { Tank } from "../entities/tank";

// Подключаем управление наводчиком
export function setupGunnerController(
    scene: Scene,
    tank: Tank
): void {

    const keys = new Set<string>();

    window.addEventListener("keydown", (event) => {
        keys.add(event.code);
    });

    window.addEventListener("keyup", (event) => {
        keys.delete(event.code);
    });

    window.addEventListener("blur", () => {
        keys.clear();
    });

    // Скорость вращения башни
    const rotationSpeed = 45 * Math.PI / 180;

    // Параметры вертикального наведения
    const elevationSpeed = 20 * Math.PI / 180;
    const minElevation = -10 * Math.PI / 180;
    const maxElevation = 20 * Math.PI / 180;

    // Обновляем положение башни
    scene.onBeforeRenderObservable.add(() => {
        const deltaTime = scene.getEngine().getDeltaTime() / 1000;

        let rotation = 0;

        if (keys.has("KeyQ")) {
            rotation -= rotationSpeed;
        }

        if (keys.has("KeyE")) {
            rotation += rotationSpeed;
        }

        tank.turretPivot.rotation.y += rotation * deltaTime;
        // Управляем наклоном орудия
        let elevation = 0;

        if (keys.has("KeyR")) {
            elevation += elevationSpeed;
        }

        if (keys.has("KeyF")) {
            elevation -= elevationSpeed;
        }

        // Ограничиваем углы наведения
        const currentElevation = -tank.gunPivot.rotation.x;
        const nextElevation = currentElevation + elevation * deltaTime;

        tank.gunPivot.rotation.x = -Math.max(
            minElevation,
            Math.min(maxElevation, nextElevation)
        );
    });
}