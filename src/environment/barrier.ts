import {
    Scene,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    Color3,
    VertexData
} from "@babylonjs/core";

import { ObstacleConfig } from "../../shared/mapConfig";

// Создаём бетонное заграждение
export function createBarrier(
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

    const concreteMaterial = createMaterial(
        "concrete", 0.58, 0.58, 0.54
    );

    const metalMaterial = createMaterial(
        "metal", 0.25, 0.26, 0.24
    );

    const stripeMaterial = createMaterial(
        "stripe", 0.72, 0.59, 0.18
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

    // Поперечный профиль заграждения
    const profile = [
        { y: 0, z: -depth / 2 },
        { y: height * 0.15, z: -depth / 2 },
        { y: height * 0.45, z: -depth * 0.25 },
        { y: height, z: -depth * 0.15 },
        { y: height, z: depth * 0.15 },
        { y: height * 0.45, z: depth * 0.25 },
        { y: height * 0.15, z: depth / 2 },
        { y: 0, z: depth / 2 }
    ];

    const positions: number[] = [];
    const indices: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];

    // Вершины двух торцов
    for (const side of [-1, 1]) {
        for (const point of profile) {

            positions.push(
                side * width / 2,
                point.y,
                point.z
            );

            uvs.push(
                point.z / depth + 0.5,
                point.y / height
            );
        }
    }

    // Продольные поверхности
    const count = profile.length;

    for (let i = 0; i < count; i++) {

        const next = (i + 1) % count;

        indices.push(
            i, i + count, next + count,
            i, next + count, next
        );
    }

    // Закрываем торцы
    for (let i = 1; i < count - 1; i++) {

        indices.push(
            0, i, i + 1
        );

        indices.push(
            count, count + i + 1, count + i
        );
    }

    VertexData.ComputeNormals(
        positions, indices, normals
    );

    const vertexData = new VertexData();

    vertexData.positions = positions;
    vertexData.indices = indices;
    vertexData.normals = normals;
    vertexData.uvs = uvs;

    const barrier = new Mesh(
        `${id}_body`, scene
    );

    vertexData.applyToMesh(barrier);

    barrier.convertToFlatShadedMesh();
    barrier.position.set(x, 0, z);
    barrier.material = concreteMaterial;

    meshes.push(barrier);

    // Металлические монтажные петли
    for (const side of [-1, 1]) {

        const loop = MeshBuilder.CreateTorus(
            `${id}_liftingLoop`,
            {
                diameter: 0.22,
                thickness: 0.035,
                tessellation: 12
            },
            scene
        );

        loop.rotation.x = Math.PI / 2;

        loop.position.set(
            x + side * width * 0.3,
            height - 0.015,
            z
        );

        loop.material = metalMaterial;
        meshes.push(loop);
    }

    // Предупреждающие полосы
    const stripeCount = Math.floor(width / 0.8);

    const stripeAngle = Math.atan2(
        depth * 0.1,
        height * 0.55
    );

    for (const side of [-1, 1]) {
        for (let i = 0; i < stripeCount; i++) {

            const localX =
                -width / 2 +
                (i + 0.5) * width / stripeCount;

            const stripe = addBox(
                "warningStripe",
                0.35, height * 0.4, 0.012,
                localX,
                height * 0.725,
                side * (depth * 0.2 + 0.008),
                stripeMaterial
            );

            stripe.rotation.x = -side * stripeAngle;
        }
    }

    // Объединяем элементы по материалам
    const result: Mesh[] = [];

    for (const material of [
        concreteMaterial,
        metalMaterial,
        stripeMaterial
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