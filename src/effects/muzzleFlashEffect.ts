import {
    Scene,
    Vector3,
    Color3,
    Color4,
    DynamicTexture,
    ParticleSystem,
    PointLight
} from "@babylonjs/core";

import { Tank } from "../entities/tank";

// Создаём текстуру вспышки
function createFlashTexture(scene: Scene): DynamicTexture {

    const size = 128;

    const texture = new DynamicTexture(
        "flashTexture",
        { width: size, height: size },
        scene,
        true
    );

    texture.hasAlpha = true;

    const context = texture.getContext();
    const center = size / 2;

    const gradient = context.createRadialGradient(
        center, center, 0,
        center, center, center
    );

    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.2, "rgba(255,255,220,1)");
    gradient.addColorStop(0.5, "rgba(255,180,40,0.8)");
    gradient.addColorStop(0.8, "rgba(255,80,0,0.3)");
    gradient.addColorStop(1, "rgba(255,40,0,0)");

    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);

    texture.update();

    return texture;
}

// Воспроизводим вспышку при выстреле
export function playMuzzleFlash(
    scene: Scene,
    tank: Tank
): void {

    // Определяем положение конца ствола
    tank.gunPivot.computeWorldMatrix(true);

    const direction = tank.gunPivot.getDirection(
        Vector3.Forward()
    ).normalize();

    const position = tank.gunPivot
        .getAbsolutePosition()
        .add(direction.scale(3.1));

    // Создаём частицы вспышки
    const flash = new ParticleSystem(
        "muzzleFlash", 30, scene
    );

    flash.particleTexture = createFlashTexture(scene);
    flash.emitter = position;

    flash.minEmitBox = Vector3.Zero();
    flash.maxEmitBox = Vector3.Zero();

    flash.direction1 = direction.scale(0.8);
    flash.direction2 = direction.scale(1.2);

    flash.minSize = 0.6;
    flash.maxSize = 1.5;

    flash.minLifeTime = 0.06;
    flash.maxLifeTime = 0.15;

    flash.minEmitPower = 2;
    flash.maxEmitPower = 5;

    flash.color1 = new Color4(1, 1, 1, 1);
    flash.color2 = new Color4(1, 0.8, 0.4, 1);
    flash.colorDead = new Color4(1, 0.3, 0, 0);

    flash.blendMode = ParticleSystem.BLENDMODE_ADD;

    flash.emitRate = 0;
    flash.manualEmitCount = 30;

    flash.targetStopDuration = 0.15;
    flash.disposeOnStop = true;

    flash.start();

    // Кратковременно освещаем окружение
    const light = new PointLight(
        "muzzleFlashLight",
        position,
        scene
    );

    light.diffuse = new Color3(1, 0.65, 0.2);
    light.intensity = 4;
    light.range = 10;

    let elapsed = 0;
    const duration = 0.12;

    // Плавно гасим источник света
    const observer = scene.onBeforeRenderObservable.add(() => {

        elapsed += scene.getEngine().getDeltaTime() / 1000;

        const progress = Math.min(elapsed / duration, 1);

        light.intensity = 4 * (1 - progress);

        if (progress >= 1) {
            scene.onBeforeRenderObservable.remove(observer);
            light.dispose();
        }
    });
}