import {
    Scene,
    DynamicTexture,
    ParticleSystem,
    Vector3,
    Color4
} from "@babylonjs/core";

import { SMOKE_RADIUS, ABILITIES } from "../../shared/abilityConfig";

// Создаём текстуру дымовой частицы
function createSmokeTexture(scene: Scene): DynamicTexture {

    const size = 128;

    const texture = new DynamicTexture(
        "smokeTexture",
        { width: size, height: size },
        scene,
        true
    );

    texture.hasAlpha = true;

    const context = texture.getContext();
    const center = size / 2;

    // Создаём плавный радиальный градиент
    const gradient = context.createRadialGradient(
        center, center, 0,
        center, center, center
    );

    gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
    gradient.addColorStop(0.3, "rgba(255, 255, 255, 1)");
    gradient.addColorStop(0.6, "rgba(255, 255, 255, 0.9)");
    gradient.addColorStop(0.85, "rgba(255, 255, 255, 0.4)");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");

    context.clearRect(0, 0, size, size);

    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);

    texture.update();

    return texture;
}

// Создаём визуальный эффект дымовой завесы
export function createSmokeEffect(
    scene: Scene,
    x: number,
    z: number
): ParticleSystem {

    const smoke = new ParticleSystem(
        "smokeEffect",
        1500,
        scene
    );

    smoke.particleTexture = createSmokeTexture(scene);

    // Центр дымовой зоны
    smoke.emitter = new Vector3(x, 0, z);

    // Распределяем частицы внутри цилиндра
    smoke.createCylinderEmitter(
        SMOKE_RADIUS - 3,
        8,
        1,
        0
    );

    smoke.minSize = 6;
    smoke.maxSize = 9;

    // Цвет и прозрачность
    smoke.color1 = new Color4(0.45, 0.45, 0.45, 0);
    smoke.color2 = new Color4(0.55, 0.55, 0.55, 0);
    smoke.colorDead = new Color4(0.5, 0.5, 0.5, 0);

    // Время жизни частиц
    smoke.minLifeTime = 60;
    smoke.maxLifeTime = 60;

    // Скорость появления частиц
    smoke.emitRate = 0;
    smoke.manualEmitCount = 1500;

    // Медленное движение дыма
    smoke.minEmitPower = 0.02;
    smoke.maxEmitPower = 0.08;
    smoke.gravity = Vector3.Zero();

    // Медленное вращение частиц
    smoke.minAngularSpeed = -0.05;
    smoke.maxAngularSpeed = 0.05;

    smoke.blendMode = ParticleSystem.BLENDMODE_STANDARD;

    // Отключаем запись частиц в буфер глубины
    smoke.forceDepthWrite = false;

    smoke.start();

    return smoke;
}

// Обновляем прозрачность дымовой завесы
export function updateSmokeOpacity(
    smoke: ParticleSystem,
    remainingTime: number
): void {

    const fadeInDuration = 0.5;
    const fadeOutDuration = 1;

    const elapsedTime = ABILITIES.smoke.duration - remainingTime;

    // Плавное появление
    const fadeIn = Math.max(
        0,
        Math.min(1, elapsedTime / fadeInDuration)
    );

    // Плавное исчезновение
    const fadeOut = Math.max(
        0,
        Math.min(1, remainingTime / fadeOutDuration)
    );

    const opacity = Math.pow(Math.min(fadeIn, fadeOut), 3);

    for (const particle of smoke.particles) {
        particle.color.a = opacity;
    }
}