import {
    Scene,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    Color3,
    VertexData
} from "@babylonjs/core";

import { ObstacleConfig } from "../../shared/mapConfig";

// Создаём промышленный склад
export function createWarehouse(
    scene: Scene,
    config: ObstacleConfig
): Mesh[] {

    const { id, x, z, width, depth, height } = config;

    // Высота крыши и стен
    const roofHeight = height * 0.25;
    const wallHeight = height - roofHeight;

    const meshes: Mesh[] = [];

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
        "walls", 0.48, 0.29, 0.21
    );

    const roofMaterial = createMaterial(
        "roof", 0.22, 0.24, 0.25
    );

    const concreteMaterial = createMaterial(
        "concrete", 0.45, 0.45, 0.42
    );

    const windowMaterial = createMaterial(
        "windows", 0.12, 0.18, 0.21
    );

    const doorMaterial = createMaterial(
        "doors", 0.24, 0.28, 0.23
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
        width + 0.04, 0.6, depth + 0.04,
        0, 0.3, 0,
        concreteMaterial
    );

    // Создаём двускатную крышу
    const roof = new Mesh(`${id}_roof`, scene);

    const hw = width / 2 + 0.15;
    const hd = depth / 2 + 0.15;

    const positions = [
        -hw, wallHeight, -hd, // 0
        hw, wallHeight, -hd, // 1
        0, height, -hd, // 2

        -hw, wallHeight, hd, // 3
        hw, wallHeight, hd, // 4
        0, height, hd  // 5
    ];

    const indices = [
        // Передний и задний фронтоны
        0, 1, 2,
        3, 5, 4,

        // Левый скат
        0, 2, 5,
        0, 5, 3,

        // Правый скат
        1, 4, 5,
        1, 5, 2,

        // Нижняя поверхность
        0, 3, 4,
        0, 4, 1
    ];

    const normals: number[] = [];

    VertexData.ComputeNormals(
        positions, indices, normals
    );

    const vertexData = new VertexData();

    vertexData.positions = positions;
    vertexData.indices = indices;
    vertexData.normals = normals;

    // Добавляем UV-координаты крыши
    vertexData.uvs = [
        0, 0,
        1, 0,
        0.5, 1,
        0, 0,
        1, 0,
        0.5, 1
    ];

    vertexData.applyToMesh(roof);

    roof.convertToFlatShadedMesh();
    roof.position.set(x, 0, z);
    roof.material = roofMaterial;

    meshes.push(roof);

    // Ворота на передней и задней стенах
    for (const side of [-1, 1]) {

        addBox(
            "gate",
            5, 4.5, 0.08,
            0, 2.25,
            side * (depth / 2 + 0.04),
            doorMaterial
        );

        // Окна рядом с воротами
        for (const offset of [-1, 1]) {

            addBox(
                "frontWindow",
                3, 1.8, 0.06,
                offset * width * 0.3,
                wallHeight * 0.7,
                side * (depth / 2 + 0.03),
                windowMaterial
            );
        }
    }

    // Окна вдоль боковых стен
    const windowCount = Math.floor(depth / 5);

    for (const side of [-1, 1]) {

        for (let i = 0; i < windowCount; i++) {

            const localZ =
                -depth / 2 +
                (i + 0.5) * depth / windowCount;

            addBox(
                "sideWindow",
                0.06, 1.8, 2.8,
                side * (width / 2 + 0.03),
                wallHeight * 0.7,
                localZ,
                windowMaterial
            );
        }
    }

    // Создаём оконные рамы
    const windows = meshes.filter(
        mesh => mesh.material === windowMaterial
    );

    for (const window of windows) {

        const bounds = window.getBoundingInfo().boundingBox;
        const size = bounds.maximum.subtract(bounds.minimum);

        const isFront = size.z < size.x;

        const w = isFront ? size.x : size.z;
        const h = size.y;

        const localX = window.position.x - x;
        const localZ = window.position.z - z;
        const y = window.position.y;

        // Создаём элемент оконной рамы
        function addFrame(
            offset: number,
            offsetY: number,
            frameWidth: number,
            frameHeight: number
        ): void {

            addBox(
                "windowFrame",
                isFront ? frameWidth : 0.14,
                frameHeight,
                isFront ? 0.14 : frameWidth,
                localX + (isFront ? offset : 0),
                y + offsetY,
                localZ + (isFront ? 0 : offset),
                concreteMaterial
            );
        }

        // Вертикальные элементы
        for (const offset of [-w / 2, 0, w / 2]) {
            addFrame(offset, 0, 0.12, h + 0.12);
        }

        // Горизонтальные элементы
        for (const offsetY of [-h / 2, 0, h / 2]) {
            addFrame(0, offsetY, w - 0.12, 0.12);
        }
    }

    // Детализируем металлические ворота
    for (const side of [-1, 1]) {

        const gateZ = side * (depth / 2 + 0.1);

        // Вертикальные рёбра жёсткости
        for (let i = -4; i <= 4; i++) {

            addBox(
                "gateRib",
                0.08, 4.3, 0.08,
                i * 0.5, 2.25, gateZ,
                doorMaterial
            );
        }

        // Боковые элементы окантовки
        for (const offset of [-1, 1]) {

            addBox(
                "gateFrame",
                0.18, 4.5, 0.18,
                offset * 2.5, 2.25, gateZ,
                concreteMaterial
            );
        }

        // Верхняя перемычка
        addBox(
            "gateLintel",
            5.18, 0.2, 0.18,
            0, 4.5, gateZ,
            concreteMaterial
        );

        // Центральный стык створок
        addBox(
            "gateSeam",
            0.06, 4.3, 0.04,
            0, 2.25,
            side * (depth / 2 + 0.15),
            roofMaterial
        );
    }

    // Создаём угловые колонны
    for (const sideX of [-1, 1]) {
        for (const sideZ of [-1, 1]) {

            addBox(
                "cornerColumn",
                0.6, wallHeight, 0.6,
                sideX * (width / 2 - 0.2),
                wallHeight / 2,
                sideZ * (depth / 2 - 0.2),
                concreteMaterial
            );
        }
    }

    // Создаём колонны между боковыми окнами
    for (const side of [-1, 1]) {

        for (let i = 1; i < windowCount; i++) {

            const localZ =
                -depth / 2 +
                i * depth / windowCount;

            addBox(
                "sideColumn",
                0.4, wallHeight, 0.5,
                side * (width / 2 - 0.05),
                wallHeight / 2,
                localZ,
                concreteMaterial
            );
        }
    }

    // Создаём колонны на переднем и заднем фасадах
    for (const side of [-1, 1]) {
        for (const offset of [-1, 1]) {

            addBox(
                "frontColumn",
                0.5, wallHeight, 0.4,
                offset * width * 0.2,
                wallHeight / 2,
                side * (depth / 2 - 0.05),
                concreteMaterial
            );
        }
    }

    // Создаём водосточные трубы
    for (const sideX of [-1, 1]) {
        for (const sideZ of [-1, 1]) {

            const pipe = MeshBuilder.CreateCylinder(
                `${id}_drainPipe`,
                {
                    diameter: 0.18,
                    height: wallHeight - 0.3,
                    tessellation: 8
                },
                scene
            );

            pipe.position.set(
                x + sideX * (width / 2 + 0.12),
                (wallHeight - 0.3) / 2 + 0.3,
                z + sideZ * (depth / 2 - 0.6)
            );

            pipe.material = roofMaterial;
            meshes.push(pipe);
        }
    }

    // Создаём козырьки над воротами
    for (const side of [-1, 1]) {

        // Металлический козырёк
        const canopy = addBox(
            "gateCanopy",
            5.8, 0.15, 1.2,
            0, 4.85,
            side * (depth / 2 + 0.6),
            roofMaterial
        );

        canopy.rotation.x = side * 0.08;

        // Опорные кронштейны
        for (const offset of [-1, 1]) {

            const support = addBox(
                "canopySupport",
                0.12, 0.12, 1.3,
                offset * 2.4, 4.4,
                side * (depth / 2 + 0.45),
                roofMaterial
            );

            support.rotation.x = -side * Math.PI / 4;
        }
    }

    // Объединяем элементы по материалам
    const result: Mesh[] = [];

    for (const material of [
        wallMaterial,
        roofMaterial,
        concreteMaterial,
        windowMaterial,
        doorMaterial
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