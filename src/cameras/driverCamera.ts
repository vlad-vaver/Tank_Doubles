import { Scene, FreeCamera, Vector3 } from "@babylonjs/core";
import { Tank } from "../entities/tank";

// Создаём камеру водителя
export function createDriverCamera(
    scene: Scene,
    tank: Tank
): FreeCamera {

    const camera = new FreeCamera(
        "driverCamera",
        new Vector3(0, 1.45, 3.05),
        scene
    );

    // Привязываем камеру к корпусу танка
    camera.parent = tank.root;

    // Направляем камеру вперёд
    camera.rotation = Vector3.Zero();

    // Настраиваем параметры обзора
    camera.fov = 80 * Math.PI / 180;
    camera.minZ = 0.05;

    return camera;
}