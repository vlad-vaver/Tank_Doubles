import {
    Scene,
    MeshBuilder,
    StandardMaterial,
    Color3
} from "@babylonjs/core";

import { MAP_SIZE } from "../../shared/mapConfig";
import { SONAR_WAVE_DURATION } from "../../shared/abilityConfig";

// Создаём визуальную волну сонара
export function playSonarEffect(
    scene: Scene,
    x: number,
    z: number
): void {

    // Создаём кольцо
    const wave = MeshBuilder.CreateTorus("sonarWave", {
        diameter: 2,
        thickness: 0.025,
        tessellation: 128
    }, scene);

    wave.position.set(x, 0.15, z);
    wave.isPickable = false;

    // Настраиваем материал волны
    const material = new StandardMaterial("sonarMaterial", scene);

    material.diffuseColor = Color3.Black();
    material.specularColor = Color3.Black();
    material.emissiveColor = new Color3(0.3, 0.8, 1);
    material.disableLighting = true;
    material.alpha = 0.8;

    wave.material = material;

    // Отображаем волну поверх препятствий
    wave.renderingGroupId = 1;

    // Рассчитываем расстояние до дальнего угла карты
    const halfMap = MAP_SIZE / 2;

    const maxRadius = Math.hypot(
        halfMap + Math.abs(x),
        halfMap + Math.abs(z)
    );

    let elapsed = 0;

    // Анимируем расширение кольца
    const observer = scene.onBeforeRenderObservable.add(() => {

        elapsed += scene.getEngine().getDeltaTime() / 1000;

        const progress = Math.min(
            elapsed / SONAR_WAVE_DURATION,
            1
        );

        const radius = Math.max(0.1, maxRadius * progress);

        wave.scaling.set(radius, 1, radius);

        // Постепенно уменьшаем непрозрачность
        material.alpha = 0.8 * (1 - progress);

        // Удаляем эффект после завершения
        if (progress >= 1) {

            scene.onBeforeRenderObservable.remove(observer);

            wave.dispose();
            material.dispose();
        }
    });
}