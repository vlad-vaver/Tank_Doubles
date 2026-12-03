import {
    Scene,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    Color3
} from "@babylonjs/core";

import { ObstacleConfig } from "../../shared/mapConfig";

// Создаём секцию разрушенного здания
export function createRuinedBuilding(
    scene: Scene,
    config: ObstacleConfig
): Mesh[] {

    const { id, x, z, width, depth, height } = config;

    const meshes: Mesh[] = [];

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
        "walls", 0.46, 0.27, 0.19
    );

    const brickMaterial = createMaterial(
        "bricks", 0.38, 0.21, 0.15
    );

    const concreteMaterial = createMaterial(
        "concrete", 0.43, 0.42, 0.39
    );

    const burntMaterial = createMaterial(
        "burnt", 0.19, 0.16, 0.14
    );

    const metalMaterial = createMaterial(
        "metal", 0.23, 0.21, 0.19
    );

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

    // Основная кирпичная стена
    addBox(
        "wall",
        width, height, depth,
        0, height / 2, 0,
        wallMaterial
    );

    // Бетонный фундамент
    addBox(
        "foundation",
        width + 0.06, 0.4, depth + 0.06,
        0, 0.2, 0,
        concreteMaterial
    );

    // Определяем направление стены
    const alongX = width > depth;
    const length = alongX ? width : depth;
    const thickness = alongX ? depth : width;

    // Неровный верхний край стены
    const sectionCount = Math.ceil(length / 0.8);
    const sectionWidth = length / sectionCount;

    for (let i = 0; i < sectionCount; i++) {

        const offset =
            -length / 2 + (i + 0.5) * sectionWidth;

        // Повторяемая высота без случайных значений
        const extraHeight =
            0.15 + ((i * 7) % 5) * 0.13;

        addBox(
            "brokenEdge",
            alongX ? sectionWidth - 0.04 : thickness - 0.15,
            extraHeight,
            alongX ? thickness - 0.15 : sectionWidth - 0.04,
            alongX ? offset : 0,
            height + extraHeight / 2,
            alongX ? 0 : offset,
            brickMaterial
        );
    }

    // Выступающие кирпичи на поверхности стен
    for (const side of [-1, 1]) {

        const brickCount = Math.floor(length * 2);

        for (let i = 0; i < brickCount; i++) {

            const offset =
                -length / 2 + 0.3 +
                i * (length - 0.6) / brickCount;

            const brickY =
                0.6 + ((i * 13) % 17) / 17 * (height - 1);

            const surface =
                side * (thickness / 2 + 0.025);

            addBox(
                "exposedBrick",
                alongX ? 0.42 : 0.08,
                0.2,
                alongX ? 0.08 : 0.42,
                alongX ? offset : surface,
                brickY,
                alongX ? surface : offset,
                brickMaterial
            );
        }
    }

    // Обгоревшие участки стен
    const burntCount = Math.max(1, Math.floor(length / 5));

    for (const side of [-1, 1]) {
        for (let i = 0; i < burntCount; i++) {

            const offset =
                -length / 2 +
                (i + 0.5) * length / burntCount;

            const burntHeight = height * 0.3;
            const surface =
                side * (thickness / 2 + 0.01);

            addBox(
                "burntWall",
                alongX ? 1.4 : 0.025,
                burntHeight,
                alongX ? 0.025 : 1.4,
                alongX ? offset : surface,
                height - burntHeight / 2,
                alongX ? surface : offset,
                burntMaterial
            );
        }
    }

    // Торчащая металлическая арматура
    const rodCount = Math.max(2, Math.floor(length / 2.5));

    for (let i = 0; i < rodCount; i++) {

        const offset =
            -length / 2 +
            (i + 0.5) * length / rodCount;

        const rodHeight = 0.8 + (i % 3) * 0.25;

        const rod = MeshBuilder.CreateCylinder(
            `${id}_rebar`,
            {
                diameter: 0.055,
                height: rodHeight,
                tessellation: 6
            },
            scene
        );

        rod.position.set(
            x + (alongX ? offset : 0),
            height + rodHeight / 2,
            z + (alongX ? 0 : offset)
        );

        rod.rotation.x = Math.sin(i * 3) * 0.35;
        rod.rotation.z = Math.cos(i * 5) * 0.4;

        rod.material = metalMaterial;
        meshes.push(rod);
    }

    // Кирпичные и бетонные обломки
    const debrisCount = Math.floor(length * 2.5);

    for (const side of [-1, 1]) {
        for (let i = 0; i < debrisCount; i++) {

            const offset =
                -length / 2 + 0.4 +
                i * (length - 0.8) / debrisCount;

            const distance =
                thickness / 2 + 0.15 +
                ((i * 7) % 9) * 0.09;

            const size = 0.18 + (i % 5) * 0.08;

            const debris = addBox(
                "debris",
                size * 1.4,
                size * 0.65,
                size,
                alongX ? offset : side * distance,
                size * 0.4,
                alongX ? side * distance : offset,
                i % 3 === 0
                    ? concreteMaterial
                    : brickMaterial
            );

            debris.rotation.y = i * 1.7;
            debris.rotation.x = Math.sin(i * 2) * 0.3;
            debris.rotation.z = Math.cos(i * 3) * 0.25;

            debris.isPickable = false;
        }
    }

    // Остатки крыши на западной стене
    if (id === "ruin_02") {

        for (let i = 0; i < 4; i++) {

            const localZ = -length / 2 + 3 + i * 5;

            // Металлическая несущая балка
            const beam = addBox(
                "roofBeam",
                3.2, 0.2, 0.18,
                thickness / 2 + 1.4,
                height - 0.45,
                localZ,
                metalMaterial
            );

            beam.rotation.z = -0.12;

            // Фрагмент бетонного перекрытия
            const slab = addBox(
                "brokenRoof",
                2.5 + (i % 3) * 0.3,
                0.25,
                1.8 + (i % 2) * 0.6,
                thickness / 2 + 1,
                height - 0.25,
                localZ,
                concreteMaterial
            );

            slab.rotation.z = -0.12;
            slab.rotation.y = Math.sin(i) * 0.08;
        }
    }

    // Объединяем элементы по материалам
    const result: Mesh[] = [];

    for (const material of [
        wallMaterial,
        brickMaterial,
        concreteMaterial,
        burntMaterial,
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