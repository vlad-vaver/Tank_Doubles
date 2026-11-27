import {
    Scene,
    ArcRotateCamera,
    Vector3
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

    // Камера следует за позицией танка
    scene.onBeforeRenderObservable.add(() => {
        camera.target.copyFrom(tank.root.position);
        camera.target.y += 4;
    });

    return camera;
}