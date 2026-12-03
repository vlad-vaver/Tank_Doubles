import {
    Scene,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    Color3
} from "@babylonjs/core";

import { ObstacleConfig } from "../../shared/mapConfig";

// Создаём грузовой контейнер
export function createContainer(
    scene: Scene,
    config: ObstacleConfig
): Mesh[] {

    const { id, x, z, width, depth, height } = config;

    const meshes: Mesh[] = [];

    // Варианты окраски контейнера
    const colors = {
        red: new Color3(0.48, 0.19, 0.14),
        blue: new Color3(0.19, 0.30, 0.43),
        green: new Color3(0.29, 0.37, 0.22)
    };

    const bodyMaterial = new StandardMaterial(
        `${id}_body`, scene
    );

    bodyMaterial.diffuseColor =
        colors[config.color ?? "red"];

    bodyMaterial.specularColor = Color3.Black();

    // Материал усиленного каркаса
    const frameMaterial = new StandardMaterial(
        `${id}_frame`, scene
    );

    frameMaterial.diffuseColor =
        bodyMaterial.diffuseColor.scale(0.65);

    frameMaterial.specularColor = Color3.Black();

    // Материал металлической фурнитуры
    const metalMaterial = new StandardMaterial(
        `${id}_metal`, scene
    );

    metalMaterial.diffuseColor = new Color3(
        0.38, 0.39, 0.37
    );

    metalMaterial.specularColor = Color3.Black();

    // Создаём элементы контейнера
    function addBox(
        name: string,
        w: number,
        h: number,
        d: number,
        localX: number,
        y: number,
        localZ: number,
        material: StandardMaterial
    ): Mesh {

        const mesh = MeshBuilder.CreateBox(
            `${id}_${name}`,
            { width: w, height: h, depth: d },
            scene
        );

        mesh.position.set(
            x + localX,
            y,
            z + localZ
        );

        mesh.material = material;
        meshes.push(mesh);

        return mesh;
    }

    // Основной металлический корпус
    addBox(
        "body",
        width - 0.16,
        height - 0.16,
        depth - 0.16,
        0, height / 2, 0,
        bodyMaterial
    );

    // Вертикальные угловые стойки
    for (const sideX of [-1, 1]) {
        for (const sideZ of [-1, 1]) {

            addBox(
                "cornerPost",
                0.18, height, 0.18,
                sideX * (width / 2 - 0.09),
                height / 2,
                sideZ * (depth / 2 - 0.09),
                frameMaterial
            );
        }
    }

    // Верхние и нижние балки каркаса
    for (const y of [0.09, height - 0.09]) {

        for (const side of [-1, 1]) {

            addBox(
                "longBeam",
                width - 0.36, 0.18, 0.18,
                0, y,
                side * (depth / 2 - 0.09),
                frameMaterial
            );

            addBox(
                "shortBeam",
                0.18, 0.18, depth - 0.36,
                side * (width / 2 - 0.09),
                y, 0,
                frameMaterial
            );
        }
    }

    // Рёбра жёсткости длинных стенок
    const ribCount = Math.floor(width / 0.3);

    for (const side of [-1, 1]) {
        for (let i = 1; i < ribCount; i++) {

            addBox(
                "wallRib",
                0.12, height - 0.36, 0.08,
                -width / 2 + i * width / ribCount,
                height / 2,
                side * (depth / 2 - 0.04),
                bodyMaterial
            );
        }
    }

    // Двустворчатые двери
    const doorWidth = (depth - 0.4) / 2;
    const doorHeight = height - 0.4;

    for (const side of [-1, 1]) {

        const doorZ = side * (doorWidth / 2 + 0.025);

        // Дверное полотно
        addBox(
            "door",
            0.04, doorHeight, doorWidth,
            width / 2 - 0.06,
            height / 2,
            doorZ,
            frameMaterial
        );

        // Дверные петли
        for (const y of [0.4, height / 2, height - 0.4]) {

            addBox(
                "doorHinge",
                0.06, 0.16, 0.22,
                width / 2 - 0.03,
                y,
                side * (depth / 2 - 0.24),
                metalMaterial
            );
        }

        // Запорные штанги
        for (const offset of [-0.25, 0.25]) {

            const rodZ = doorZ + offset;

            const rod = MeshBuilder.CreateCylinder(
                `${id}_lockingRod`,
                {
                    diameter: 0.045,
                    height: doorHeight - 0.1,
                    tessellation: 8
                },
                scene
            );

            rod.position.set(
                x + width / 2 - 0.025,
                height / 2,
                z + rodZ
            );

            rod.material = metalMaterial;
            meshes.push(rod);

            // Ручка запорного механизма
            addBox(
                "lockingHandle",
                0.06, 0.05, 0.24,
                width / 2 - 0.03,
                height * 0.35,
                rodZ + 0.1,
                metalMaterial
            );
        }
    }

    // Рёбра жёсткости крыши
    const roofRibCount = Math.floor(width / 0.4);

    for (let i = 1; i < roofRibCount; i++) {

        addBox(
            "roofRib",
            0.12, 0.08, depth - 0.36,
            -width / 2 + i * width / roofRibCount,
            height - 0.04,
            0,
            bodyMaterial
        );
    }

    // Объединяем элементы по материалам
    const result: Mesh[] = [];

    for (const material of [
        bodyMaterial,
        frameMaterial,
        metalMaterial
    ]) {

        const group = meshes.filter(
            mesh => mesh.material === material
        );

        const merged = Mesh.MergeMeshes(
            group, true, true
        );

        if (merged) {
            result.push(merged);
        }
    }

    return result;
}