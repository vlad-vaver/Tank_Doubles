import { Scene, FreeCamera, Vector3 } from "@babylonjs/core";
import { Tank } from "../entities/tank";

// Создаём камеру снайперского режима
export function createSniperCamera(
    scene: Scene,
    tank: Tank
): FreeCamera {

    const camera = new FreeCamera(
        "sniperCamera",
        new Vector3(0, 0.2, 0.1),
        scene
    );

    camera.parent = tank.gunPivot;
    camera.rotation = Vector3.Zero();

    // Настраиваем увеличенный обзор
    camera.fov = 25 * Math.PI / 180;
    camera.minZ = 0.05;

    return camera;
}