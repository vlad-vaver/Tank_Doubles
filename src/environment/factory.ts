import {
    Scene,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    Color3
} from "@babylonjs/core";

import { ObstacleConfig } from "../../shared/mapConfig";

// Создаём заводской корпус
export function createFactory(
    scene: Scene,
    config: ObstacleConfig
): Mesh[] {

    const { id, x, z, width, depth, height } = config;

    const meshes: Mesh[] = [];

    const parapetHeight = 0.6;
    const wallHeight = height - parapetHeight;

    // Создаём материалы
    function createMaterial(
        name: string,
        r: number,
        g: number,
        b: number
    ): StandardMaterial {

        const material = new StandardMaterial(
            `${id}_${name}`, scene
        );

        material.diffuseColor = new Color3(r, g, b);
        material.specularColor = Color3.Black();

        return material;
    }

    const wallMaterial = createMaterial(
        "walls", 0.55, 0.55, 0.51
    );

    const concreteMaterial = createMaterial(
        "concrete", 0.38, 0.38, 0.35
    );

    const roofMaterial = createMaterial(
        "roof", 0.19, 0.20, 0.21
    );

    const windowMaterial = createMaterial(
        "windows", 0.13, 0.19, 0.23
    );

    const metalMaterial = createMaterial(
        "metal", 0.25, 0.27, 0.28
    );

    // Создаём элементы здания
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

    // Основной объём здания
    addBox(
        "walls",
        width, wallHeight, depth,
        0, wallHeight / 2, 0,
        wallMaterial
    );

    // Бетонный цоколь
    addBox(
        "foundation",
        width + 0.08, 0.8, depth + 0.08,
        0, 0.4, 0,
        concreteMaterial
    );

    // Плоская крыша
    addBox(
        "roof",
        width - 0.5, 0.2, depth - 0.5,
        0, wallHeight + 0.1, 0,
        roofMaterial
    );

    // Парапет вдоль боковых стен
    for (const side of [-1, 1]) {

        addBox(
            "sideParapet",
            0.3, parapetHeight, depth,
            side * (width / 2 - 0.15),
            wallHeight + parapetHeight / 2,
            0,
            concreteMaterial
        );
    }

    // Парапет вдоль передней и задней стен
    for (const side of [-1, 1]) {

        addBox(
            "frontParapet",
            width - 0.6, parapetHeight, 0.3,
            0,
            wallHeight + parapetHeight / 2,
            side * (depth / 2 - 0.15),
            concreteMaterial
        );
    }

    // Создаём промышленное окно
    function addWindow(
        localX: number,
        localZ: number,
        isFront: boolean
    ): void {

        const w = 2.8;
        const h = 4.2;
        const y = wallHeight * 0.6;

        // Остекление
        addBox(
            "window",
            isFront ? w : 0.08,
            h,
            isFront ? 0.08 : w,
            localX, y, localZ,
            windowMaterial
        );

        // Вертикальные элементы рамы
        for (const offset of [-w / 2, 0, w / 2]) {

            addBox(
                "windowFrame",
                isFront ? 0.12 : 0.16,
                h + 0.12,
                isFront ? 0.16 : 0.12,
                localX + (isFront ? offset : 0),
                y,
                localZ + (isFront ? 0 : offset),
                metalMaterial
            );
        }

        // Горизонтальные элементы рамы
        for (const offset of [-h / 2, -h / 6, h / 6, h / 2]) {

            addBox(
                "windowFrame",
                isFront ? w - 0.12 : 0.16,
                0.12,
                isFront ? 0.16 : w - 0.12,
                localX,
                y + offset,
                localZ,
                metalMaterial
            );
        }
    }

    // Окна вдоль боковых стен
    const sideWindowCount = Math.floor(depth / 5);

    for (const side of [-1, 1]) {
        for (let i = 0; i < sideWindowCount; i++) {

            addWindow(
                side * (width / 2 + 0.04),
                -depth / 2 +
                (i + 0.5) * depth / sideWindowCount,
                false
            );
        }
    }

    // Окна переднего и заднего фасадов
    const frontWindowCount = Math.floor(width / 5);

    for (const side of [-1, 1]) {
        for (let i = 0; i < frontWindowCount; i++) {

            addWindow(
                -width / 2 +
                (i + 0.5) * width / frontWindowCount,
                side * (depth / 2 + 0.04),
                true
            );
        }
    }

    // Угловые колонны
    for (const sideX of [-1, 1]) {
        for (const sideZ of [-1, 1]) {

            addBox(
                "cornerColumn",
                0.9, wallHeight, 0.9,
                sideX * (width / 2 - 0.25),
                wallHeight / 2,
                sideZ * (depth / 2 - 0.25),
                concreteMaterial
            );
        }
    }

    // Колонны вдоль боковых стен
    for (const side of [-1, 1]) {
        for (let i = 1; i < sideWindowCount; i++) {

            addBox(
                "sideColumn",
                0.6, wallHeight, 0.8,
                side * (width / 2 - 0.1),
                wallHeight / 2,
                -depth / 2 + i * depth / sideWindowCount,
                concreteMaterial
            );
        }
    }

    // Колонны переднего и заднего фасадов
    for (const side of [-1, 1]) {
        for (let i = 1; i < frontWindowCount; i++) {
            if (Math.abs(
                -width / 2 + i * width / frontWindowCount - width / 4
            ) < 1.5) continue;
            addBox(
                "frontColumn",
                0.8, wallHeight, 0.6,
                -width / 2 + i * width / frontWindowCount,
                wallHeight / 2,
                side * (depth / 2 - 0.1),
                concreteMaterial
            );
        }
    }

    // Металлические входные двери
    for (const side of [-1, 1]) {

        const doorX = width / 4;

        // Дверная коробка
        addBox(
            "doorFrame",
            2.4, 3.2, 0.18,
            doorX, 1.6,
            side * (depth / 2 + 0.09),
            concreteMaterial
        );

        // Дверное полотно
        addBox(
            "door",
            2.1, 2.9, 0.12,
            doorX, 1.45,
            side * (depth / 2 + 0.18),
            metalMaterial
        );

        // Центральный стык створок
        addBox(
            "doorSeam",
            0.05, 2.8, 0.04,
            doorX, 1.45,
            side * (depth / 2 + 0.25),
            roofMaterial
        );
    }

    // Вентиляционные установки на крыше
    for (const offset of [-1, 1]) {

        // Корпус установки
        addBox(
            "ventilationUnit",
            3, 0.9, 2,
            offset * width * 0.25,
            wallHeight + 0.65,
            0,
            metalMaterial
        );

        // Верхняя крышка
        addBox(
            "ventilationCover",
            3.2, 0.15, 2.2,
            offset * width * 0.25,
            wallHeight + 1.175,
            0,
            roofMaterial
        );

        // Вентиляционная решётка
        for (let i = -5; i <= 5; i++) {

            addBox(
                "ventilationGrille",
                0.12, 0.6, 0.08,
                offset * width * 0.25 + i * 0.24,
                wallHeight + 0.65,
                1.04,
                roofMaterial
            );
        }
    }

    // Наружные вентиляционные трубы
    for (const side of [-1, 1]) {

        const pipe = MeshBuilder.CreateCylinder(
            `${id}_ventilationPipe`,
            {
                diameter: 0.7,
                height: wallHeight - 1.5,
                tessellation: 12
            },
            scene
        );

        pipe.position.set(
            x + side * (width / 2 + 0.4),
            (wallHeight + 1.5) / 2,
            z - depth * 0.25
        );

        pipe.material = metalMaterial;
        meshes.push(pipe);

        // Горизонтальный воздуховод
        addBox(
            "ventilationDuct",
            1.2, 0.8, 0.8,
            side * (width / 2 + 0.15),
            wallHeight - 0.4,
            -depth * 0.25,
            metalMaterial
        );

        // Крепления трубы к стене
        for (let y = 2; y < wallHeight - 1; y += 2) {

            addBox(
                "pipeBracket",
                0.85, 0.15, 0.85,
                side * (width / 2 + 0.2),
                y,
                -depth * 0.25,
                roofMaterial
            );
        }
    }

    // Объединяем элементы по материалам
    const result: Mesh[] = [];

    for (const material of [
        wallMaterial,
        concreteMaterial,
        roofMaterial,
        windowMaterial,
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