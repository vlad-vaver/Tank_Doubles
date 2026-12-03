import {
    Scene,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    Color3,
    VertexData
} from "@babylonjs/core";

import { ObstacleConfig } from "../../shared/mapConfig";

// Создаём ремонтную мастерскую
export function createGarage(
    scene: Scene,
    config: ObstacleConfig
): Mesh[] {

    const { id, x, z, width, depth, height } = config;

    const meshes: Mesh[] = [];

    const roofHeight = height * 0.15;
    const wallHeight = height - roofHeight;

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
        "walls", 0.65, 0.62, 0.52
    );

    const concreteMaterial = createMaterial(
        "concrete", 0.42, 0.42, 0.39
    );

    const roofMaterial = createMaterial(
        "roof", 0.25, 0.27, 0.28
    );

    const metalMaterial = createMaterial(
        "metal", 0.32, 0.36, 0.34
    );

    const windowMaterial = createMaterial(
        "windows", 0.13, 0.19, 0.22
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
        width + 0.08, 0.5, depth + 0.08,
        0, 0.25, 0,
        concreteMaterial
    );

    // Верхняя клиновидная часть стен
    const upperWalls = new Mesh(
        `${id}_upperWalls`, scene
    );

    const hw = width / 2;
    const hd = depth / 2;
    const topHeight = height - 0.2;

    const positions = [
        -hw, wallHeight, -hd,
        hw, wallHeight, -hd,
        -hw, wallHeight, hd,
        hw, wallHeight, hd,
        -hw, topHeight, hd,
        hw, topHeight, hd
    ];

    const indices = [
        0, 2, 3,
        0, 3, 1,

        2, 4, 5,
        2, 5, 3,

        0, 4, 2,
        1, 3, 5,

        0, 1, 5,
        0, 5, 4
    ];

    const normals: number[] = [];

    VertexData.ComputeNormals(
        positions, indices, normals
    );

    const vertexData = new VertexData();

    vertexData.positions = positions;
    vertexData.indices = indices;
    vertexData.normals = normals;

    vertexData.uvs = [
        0, 0,
        1, 0,
        0, 0,
        1, 0,
        0, 1,
        1, 1
    ];

    vertexData.applyToMesh(upperWalls);

    upperWalls.convertToFlatShadedMesh();
    upperWalls.position.set(x, 0, z);
    upperWalls.material = wallMaterial;

    meshes.push(upperWalls);

    // Односкатная металлическая крыша
    const rise = topHeight - wallHeight;
    const roofAngle = Math.atan2(rise, depth);

    const roof = addBox(
        "roof",
        width + 0.4,
        0.15,
        Math.sqrt(depth * depth + rise * rise) + 0.4,
        0,
        wallHeight + rise / 2 + 0.075,
        0,
        roofMaterial
    );

    roof.rotation.x = -roofAngle;

    // Создаём гаражные ворота
    const gateWidth = width * 0.23;
    const gateHeight = wallHeight * 0.75;

    for (const offset of [-1, 0, 1]) {

        const gateX = offset * width * 0.3;
        const gateZ = depth / 2;

        // Бетонная окантовка
        addBox(
            "gateFrame",
            gateWidth + 0.4,
            gateHeight + 0.2,
            0.18,
            gateX,
            (gateHeight + 0.2) / 2,
            gateZ + 0.09,
            concreteMaterial
        );

        // Металлическое полотно
        addBox(
            "gate",
            gateWidth,
            gateHeight,
            0.12,
            gateX,
            gateHeight / 2,
            gateZ + 0.18,
            metalMaterial
        );

        // Горизонтальные рёбра ворот
        for (let i = 1; i < 10; i++) {

            addBox(
                "gateRib",
                gateWidth - 0.12,
                0.06,
                0.06,
                gateX,
                i * gateHeight / 10,
                gateZ + 0.26,
                roofMaterial
            );
        }

        // Нижняя металлическая планка
        addBox(
            "gateBottom",
            gateWidth,
            0.15,
            0.08,
            gateX,
            0.075,
            gateZ + 0.27,
            roofMaterial
        );
    }

    // Горизонтальные окна на боковых стенах
    const windowCount = Math.floor(depth / 5);

    for (const side of [-1, 1]) {
        for (let i = 0; i < windowCount; i++) {

            const localZ =
                -depth / 2 +
                (i + 0.5) * depth / windowCount;

            const windowX = side * (width / 2 + 0.04);
            const windowY = wallHeight * 0.75;

            // Оконная рама
            addBox(
                "windowFrame",
                0.14, 1.1, 2.8,
                windowX, windowY, localZ,
                concreteMaterial
            );

            // Остекление
            addBox(
                "window",
                0.08, 0.9, 2.6,
                windowX + side * 0.07,
                windowY, localZ,
                windowMaterial
            );

            // Вертикальные перегородки
            for (const offset of [-0.45, 0.45]) {

                addBox(
                    "windowDivider",
                    0.06, 0.9, 0.08,
                    windowX + side * 0.12,
                    windowY,
                    localZ + offset,
                    metalMaterial
                );
            }
        }
    }

    // Отдельная входная дверь
    const doorX = width * 0.3;

    // Дверная коробка
    addBox(
        "doorFrame",
        1.5, 2.5, 0.18,
        doorX, 1.25,
        -depth / 2 - 0.09,
        concreteMaterial
    );

    // Металлическая дверь
    addBox(
        "door",
        1.2, 2.3, 0.12,
        doorX, 1.15,
        -depth / 2 - 0.18,
        metalMaterial
    );

    // Дверная ручка
    addBox(
        "doorHandle",
        0.2, 0.06, 0.12,
        doorX + 0.4, 1.1,
        -depth / 2 - 0.28,
        roofMaterial
    );

    // Козырёк над входом
    const canopy = addBox(
        "doorCanopy",
        1.9, 0.12, 1,
        doorX, 2.7,
        -depth / 2 - 0.5,
        roofMaterial
    );

    canopy.rotation.x = -0.08;

    // Светильники над гаражными воротами
    for (const offset of [-1, 0, 1]) {

        const lampX = offset * width * 0.3;
        const lampY = gateHeight + 0.5;

        // Крепление светильника
        addBox(
            "lampBracket",
            0.12, 0.12, 0.5,
            lampX, lampY,
            depth / 2 + 0.25,
            roofMaterial
        );

        // Корпус светильника
        addBox(
            "lampHousing",
            0.5, 0.2, 0.35,
            lampX, lampY,
            depth / 2 + 0.5,
            metalMaterial
        );

        // Нижняя световая панель
        addBox(
            "lampGlass",
            0.4, 0.04, 0.25,
            lampX, lampY - 0.11,
            depth / 2 + 0.5,
            wallMaterial
        );
    }

    // Вытяжная труба на крыше
    const pipeX = -width * 0.3;
    const pipeZ = -depth * 0.25;

    const pipeBaseY =
        wallHeight +
        rise * (pipeZ / depth + 0.5) + 0.15;

    // Основание трубы
    addBox(
        "chimneyBase",
        0.9, 0.2, 0.9,
        pipeX, pipeBaseY,
        pipeZ,
        roofMaterial
    );

    // Вытяжная труба
    const chimney = MeshBuilder.CreateCylinder(
        `${id}_chimney`,
        {
            diameter: 0.45,
            height: 1.4,
            tessellation: 8
        },
        scene
    );

    chimney.position.set(
        x + pipeX,
        pipeBaseY + 0.7,
        z + pipeZ
    );

    chimney.material = metalMaterial;
    meshes.push(chimney);

    // Защитный колпак
    const chimneyCap = MeshBuilder.CreateCylinder(
        `${id}_chimneyCap`,
        {
            diameterTop: 0.1,
            diameterBottom: 0.75,
            height: 0.25,
            tessellation: 8
        },
        scene
    );

    chimneyCap.position.set(
        x + pipeX,
        pipeBaseY + 1.5,
        z + pipeZ
    );

    chimneyCap.material = roofMaterial;
    meshes.push(chimneyCap);

    // Объединяем элементы по материалам
    const result: Mesh[] = [];

    for (const material of [
        wallMaterial,
        concreteMaterial,
        roofMaterial,
        metalMaterial,
        windowMaterial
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