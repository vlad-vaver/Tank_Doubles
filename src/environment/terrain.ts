import {
    Scene,
    MeshBuilder,
    StandardMaterial,
    Color3,
    Texture,
    DynamicTexture,
    VertexBuffer
} from "@babylonjs/core";

import { MAP_SIZE } from "../../shared/mapConfig";

// Генерируем бесшовную текстуру грунта
function createSurfaceTexture(
    scene: Scene,
    name: string,
    color: [number, number, number],
    contrast: number = 1
): DynamicTexture {

    const size = 1024;

    const texture = new DynamicTexture(
        name,
        { width: size, height: size },
        scene,
        true
    );

    const ctx = texture.getContext();
    const image = ctx.getImageData(0, 0, size, size);

    // Создаём слой бесшовного шума
    function createNoiseLayer(resolution: number) {

        const values = new Float32Array(
            resolution * resolution
        );

        for (let i = 0; i < values.length; i++) {
            values[i] = Math.random();
        }

        function sample(x: number, y: number): number {

            const gx = x / size * resolution;
            const gy = y / size * resolution;

            const x0 = Math.floor(gx);
            const y0 = Math.floor(gy);

            let tx = gx - x0;
            let ty = gy - y0;

            // Сглаживаем переходы
            tx = tx * tx * (3 - 2 * tx);
            ty = ty * ty * (3 - 2 * ty);

            const x1 = (x0 + 1) % resolution;
            const y1 = (y0 + 1) % resolution;

            const a = values[y0 * resolution + x0];
            const b = values[y0 * resolution + x1];
            const c = values[y1 * resolution + x0];
            const d = values[y1 * resolution + x1];

            const top = a + (b - a) * tx;
            const bottom = c + (d - c) * tx;

            return top + (bottom - top) * ty;
        }

        return sample;
    }

    // Шум разных масштабов
    const coarse = createNoiseLayer(8);
    const medium = createNoiseLayer(32);
    const fine = createNoiseLayer(128);

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {

            const variation = (
                (coarse(x, y) - 0.5) * 12 +
                (medium(x, y) - 0.5) * 10 +
                (fine(x, y) - 0.5) * 8 +
                (Math.random() - 0.5) * 16
            ) * contrast;

            const index = (y * size + x) * 4;

            // Задаём цвет поверхности
            image.data[index] = color[0] + variation;
            image.data[index + 1] = color[1] + variation;
            image.data[index + 2] = color[2] + variation;
            image.data[index + 3] = 255;
        }
    }

    ctx.putImageData(image, 0, 0);

    texture.update();

    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;

    return texture;
}

// Создаём участок дороги
function createSurface(
    scene: Scene,
    material: StandardMaterial,
    name: string,
    x: number,
    z: number,
    width: number,
    depth: number,
    elevation: number = 0.015
): void {

    const road = MeshBuilder.CreateGround(
        name,
        { width, height: depth },
        scene
    );

    road.position.set(x, elevation, z);

    // Сохраняем одинаковый масштаб текстуры
    const positions = road.getVerticesData(
        VertexBuffer.PositionKind
    )!;

    const uvs: number[] = [];

    for (let i = 0; i < positions.length; i += 3) {
        uvs.push(
            (positions[i] + x) / 10,
            (positions[i + 2] + z) / 10
        );
    }

    road.setVerticesData(VertexBuffer.UVKind, uvs);

    road.material = material;
    road.receiveShadows = true;
    road.isPickable = false;
}

// Создаём поверхность игровой карты
export function createTerrain(scene: Scene): void {

    const ground = MeshBuilder.CreateGround(
        "ground",
        { width: MAP_SIZE, height: MAP_SIZE },
        scene
    );

    // Материал поверхности
    const groundMaterial = new StandardMaterial(
        "groundMaterial",
        scene
    );

    groundMaterial.diffuseColor = Color3.White();
    const groundTexture = createSurfaceTexture(
        scene,
        "groundTexture",
        [116, 110, 96]
    );

    groundTexture.uScale = 20;
    groundTexture.vScale = 20;

    groundMaterial.diffuseTexture = groundTexture;
    groundMaterial.specularColor = Color3.Black();

    ground.material = groundMaterial;
    ground.receiveShadows = true;

    // Земля за пределами игровой зоны
    const outerGround = MeshBuilder.CreateGround(
        "outerGround",
        {
            width: 1000,
            height: 1000
        },
        scene
    );

    outerGround.position.y = -0.05;

    // Используем существующий материал грунта
    outerGround.material = groundMaterial;

    // Сохраняем масштаб текстуры
    const positions = outerGround.getVerticesData(
        VertexBuffer.PositionKind
    )!;

    const uvs: number[] = [];

    for (let i = 0; i < positions.length; i += 3) {

        uvs.push(
            positions[i] / MAP_SIZE + 0.5,
            -positions[i + 2] / MAP_SIZE + 0.5
        );
    }

    outerGround.setVerticesData(VertexBuffer.UVKind, uvs);

    outerGround.receiveShadows = true;
    outerGround.isPickable = false;

    // Материал асфальта
    const asphaltMaterial = new StandardMaterial(
        "asphaltMaterial",
        scene
    );

    const asphaltTexture = createSurfaceTexture(
        scene,
        "asphaltTexture",
        [78, 79, 81],
        0.8
    );

    asphaltTexture.uScale = 1;
    asphaltTexture.vScale = 1;

    asphaltMaterial.diffuseColor = Color3.White();
    asphaltMaterial.diffuseTexture = asphaltTexture;
    asphaltMaterial.specularColor = Color3.Black();

    // Продольные дороги
    createSurface(scene, asphaltMaterial,
        "road_center", 0, 0, 14, 200);

    createSurface(scene, asphaltMaterial,
        "road_west", -90, 0, 12, 200);

    createSurface(scene, asphaltMaterial,
        "road_east", 90, 0, 12, 200);

    // Поперечные дороги
    createSurface(scene, asphaltMaterial,
        "road_north", 0, 85, 168, 12);

    createSurface(scene, asphaltMaterial,
        "road_south", 0, -85, 168, 12);

    // Материал бетона
    const concreteMaterial = new StandardMaterial(
        "concreteMaterial",
        scene
    );

    const concreteTexture = createSurfaceTexture(
        scene,
        "concreteTexture",
        [148, 146, 137],
        0.65
    );

    // Рисуем швы между бетонными плитами
    const ctx = concreteTexture.getContext();
    const size = concreteTexture.getSize().width;

    ctx.fillStyle = "rgba(45, 43, 40, 0.65)";

    // Швы по краям текстуры
    ctx.fillRect(0, 0, size, 4);
    ctx.fillRect(0, 0, 4, size);
    ctx.fillRect(0, size - 4, size, 4);
    ctx.fillRect(size - 4, 0, 4, size);

    concreteTexture.uScale = 10 / 6;
    concreteTexture.vScale = 10 / 6;

    // Небольшие потёртости бетона
    for (let i = 0; i < 80; i++) {

        const x = 20 + Math.random() * (size - 40);
        const y = 20 + Math.random() * (size - 40);
        const radius = 5 + Math.random() * 25;

        const gradient = ctx.createRadialGradient(
            x, y, 0,
            x, y, radius
        );

        gradient.addColorStop(0, "rgba(60, 55, 45, 0.12)");
        gradient.addColorStop(1, "rgba(60, 55, 45, 0)");

        ctx.fillStyle = gradient;
        ctx.fillRect(
            x - radius,
            y - radius,
            radius * 2,
            radius * 2
        );
    }

    // Небольшие трещины
    for (let i = 0; i < 4; i++) {

        let x = 150 + Math.random() * (size - 300);
        let y = 150 + Math.random() * (size - 300);

        ctx.strokeStyle = "rgba(50, 48, 44, 0.65)";
        ctx.lineWidth = 3.5;

        ctx.beginPath();
        ctx.moveTo(x, y);

        const angle = Math.random() * Math.PI * 2;

        for (let j = 0; j < 12; j++) {

            const direction = angle + (Math.random() - 0.5) * 2;

            x += Math.cos(direction) * 25;
            y += Math.sin(direction) * 25;

            ctx.lineTo(x, y);

            // Боковые ответвления трещины
            if (j === 3 || j === 7) {

                const branchAngle = direction +
                    (Math.random() > 0.5 ? 1 : -1) *
                    (0.7 + Math.random() * 0.6);

                let bx = x;
                let by = y;

                for (let k = 0; k < 3; k++) {

                    const a = branchAngle +
                        (Math.random() - 0.5) * 1.2;

                    bx += Math.cos(a) * 18;
                    by += Math.sin(a) * 18;

                    ctx.lineTo(bx, by);
                }

                ctx.moveTo(x, y);
            }
        }

        ctx.stroke();
    }

    concreteTexture.update();

    concreteMaterial.diffuseColor = Color3.White();
    concreteMaterial.diffuseTexture = concreteTexture;
    concreteMaterial.specularColor = Color3.Black();

    // Центральная бетонная площадь
    createSurface(
        scene,
        concreteMaterial,
        "centralSquare",
        0, 0,
        48, 60,
        0.025
    );
}