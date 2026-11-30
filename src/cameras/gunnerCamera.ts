import {
    Scene,
    ArcRotateCamera,
    Vector3,
    Ray
} from "@babylonjs/core";
import { Tank } from "../entities/tank";

// Создаём независимую камеру наводчика
export function createGunnerCamera(
    scene: Scene,
    tank: Tank
): ArcRotateCamera {

    const camera = new ArcRotateCamera(
        "gunnerCamera",
        -Math.PI / 2,
        Math.PI / 2.5,
        8,
        Vector3.Zero(),
        scene
    );

    camera.fov = 70 * Math.PI / 180;
    camera.minZ = 0.05;

    // Ограничиваем вертикальное вращение камеры
    camera.lowerBetaLimit = 0.3;
    camera.upperBetaLimit = Math.PI / 2 + 0.15;

    const defaultRadius = 8;
    const collisionPadding = 0.4;

    // Камера следует за танком и учитывает препятствия
    scene.onBeforeRenderObservable.add(() => {
        camera.target.copyFrom(tank.root.position);
        camera.target.y += 4;

        // Определяем направление от танка к камере
        const direction = new Vector3(
            Math.cos(camera.alpha) * Math.sin(camera.beta),
            Math.cos(camera.beta),
            Math.sin(camera.alpha) * Math.sin(camera.beta)
        );

        const ray = new Ray(
            camera.target,
            direction,
            defaultRadius
        );

        // Проверяем препятствия на пути камеры
        const hit = scene.pickWithRay(ray, mesh =>
            mesh.isPickable &&
            mesh.isEnabled() &&
            !mesh.isDescendantOf(tank.root)
        );

        let targetRadius = defaultRadius;

        if (hit?.hit) {
            targetRadius = Math.max(
                0.1,
                hit.distance - collisionPadding
            );
        }

        // Приближаем камеру сразу, отдаляем плавно
        if (targetRadius < camera.radius) {
            camera.radius = targetRadius;
        } else {
            const dt = scene.getEngine().getDeltaTime() / 1000;
            const factor = 1 - Math.exp(-10 * dt);

            camera.radius +=
                (targetRadius - camera.radius) * factor;
        }
    });

    return camera;
}