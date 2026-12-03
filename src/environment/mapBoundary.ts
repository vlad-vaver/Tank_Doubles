import {
    Scene,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    Color3
} from "@babylonjs/core";

import { MAP_SIZE } from "../../shared/mapConfig";

// Создаём ограждение по периметру карты
export function createMapBoundary(scene: Scene): Mesh[] {

    const half = MAP_SIZE / 2;
    const wallHeight = 2.5;
    const sectionLength = 5;
    const sections = Math.round(MAP_SIZE / sectionLength);

    // Материал бетонных плит
    const wallMaterial = new StandardMaterial(
        "boundaryWallMaterial", scene
    );

    wallMaterial.diffuseColor = new Color3(0.52, 0.51, 0.47);
    wallMaterial.specularColor = Color3.Black();

    // Материал столбов
    const pillarMaterial = new StandardMaterial(
        "boundaryPillarMaterial", scene
    );

    pillarMaterial.diffuseColor = new Color3(0.42, 0.42, 0.39);
    pillarMaterial.specularColor = Color3.Black();

    const walls: Mesh[] = [];
    const pillars: Mesh[] = [];

    // Материал металлических ворот
    const gateMaterial = new StandardMaterial(
        "boundaryGateMaterial", scene
    );

    gateMaterial.diffuseColor = new Color3(0.28, 0.32, 0.30);
    gateMaterial.specularColor = Color3.Black();

    const gates: Mesh[] = [];

    // Создаём четыре стороны ограждения
    for (let side = 0; side < 4; side++) {

        const alongX = side < 2;
        const edge = (side % 2 === 0 ? -1 : 1) * (half + 0.3);

        // Бетонные секции
        for (let i = 0; i < sections; i++) {

            const offset = -half +
                (i + 0.5) * sectionLength;

            // Пропускаем секции на выездах с дорог
            if (alongX && (
                Math.abs(offset) < 10 ||
                Math.abs(offset - 90) < 5 ||
                Math.abs(offset + 90) < 5
            )) {
                continue;
            }

            const wall = MeshBuilder.CreateBox(
                `boundaryWall_${side}_${i}`,
                {
                    width: alongX ? sectionLength : 0.3,
                    height: wallHeight,
                    depth: alongX ? 0.3 : sectionLength
                },
                scene
            );

            wall.position.set(
                alongX ? offset : edge,
                wallHeight / 2,
                alongX ? edge : offset
            );

            wall.material = wallMaterial;
            walls.push(wall);
        }

        // Опорные столбы
        for (let i = 0; i <= sections; i++) {

            const offset = -half + i * sectionLength;

            // Убираем столбы внутри ворот
            if (alongX && (
                Math.abs(offset) < 10 ||
                Math.abs(offset - 90) < 5 ||
                Math.abs(offset + 90) < 5
            )) {
                continue;
            }

            const pillar = MeshBuilder.CreateBox(
                `boundaryPillar_${side}_${i}`,
                {
                    width: 0.6,
                    height: 2.8,
                    depth: 0.6
                },
                scene
            );

            pillar.position.set(
                alongX ? offset : edge,
                1.4,
                alongX ? edge : offset
            );

            pillar.material = pillarMaterial;
            pillars.push(pillar);
        }
    }

    // Создаём металлические ворота
    for (const side of [-1, 1]) {

        const z = side * (half + 0.3);

        for (const x of [-90, 0, 90]) {

            const width = x === 0 ? 20 : 10;

            const gate = MeshBuilder.CreateBox(
                `gate_${side}_${x}`,
                {
                    width,
                    height: 2.4,
                    depth: 0.15
                },
                scene
            );

            gate.position.set(x, 1.2, z);
            gate.material = gateMaterial;

            gates.push(gate);

            // Вертикальные металлические рёбра
            for (let offset = -width / 2 + 0.25;
                offset < width / 2;
                offset += 0.5) {

                const rib = MeshBuilder.CreateBox(
                    "gateRib",
                    {
                        width: 0.08,
                        height: 2.4,
                        depth: 0.22
                    },
                    scene
                );

                rib.position.set(x + offset, 1.2, z);
                rib.material = gateMaterial;

                gates.push(rib);
            }
        }
    }

    // Объединяем геометрию по материалам
    const result: Mesh[] = [];

    const mergedWalls = Mesh.MergeMeshes(walls, true, true);
    const mergedPillars = Mesh.MergeMeshes(pillars, true, true);

    if (mergedWalls) {
        mergedWalls.name = "boundaryWalls";
        result.push(mergedWalls);
    }

    if (mergedPillars) {
        mergedPillars.name = "boundaryPillars";
        result.push(mergedPillars);
    }

    const mergedGates = Mesh.MergeMeshes(gates, true, true);

    if (mergedGates) {
        mergedGates.name = "boundaryGates";
        result.push(mergedGates);
    }

    for (const mesh of result) {
        mesh.receiveShadows = true;
        mesh.isPickable = false;
    }

    return result;
}