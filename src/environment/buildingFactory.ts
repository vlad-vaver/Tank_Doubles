import {
    Scene,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    TransformNode
} from "@babylonjs/core";

import { ObstacleConfig } from "../../shared/mapConfig";

import { createWarehouse } from "./warehouse";
import { createFactory } from "./factory";
import { createGarage } from "./garage";
import { createContainer } from "./container";
import { createRuinedBuilding } from "./ruinedBuilding";
import { createBarrier } from "./barrier";

// Создаём объект окружения по его типу
function createBuildingMeshes(
    scene: Scene,
    config: ObstacleConfig,
    defaultMaterial: StandardMaterial
): Mesh[] {

    switch (config.type) {

        case "warehouse":
            return createWarehouse(scene, config);

        case "factory":
            return createFactory(scene, config);

        case "garage":
            return createGarage(scene, config);

        case "container":
            return createContainer(scene, config);

        case "ruinedBuilding":
            return createRuinedBuilding(scene, config);

        case "barrier":
            return createBarrier(scene, config);

        default: {

            // Временная геометрия без указанного типа
            const mesh = MeshBuilder.CreateBox(
                config.id,
                {
                    width: config.width,
                    height: config.height,
                    depth: config.depth
                },
                scene
            );

            mesh.position.set(
                config.x,
                config.height / 2,
                config.z
            );

            mesh.material = defaultMaterial;

            return [mesh];
        }
    }
}

// Создаём объект с учётом поворота
export function createBuilding(
    scene: Scene,
    config: ObstacleConfig,
    defaultMaterial: StandardMaterial
): Mesh[] {

    const meshes = createBuildingMeshes(
        scene,
        config,
        defaultMaterial
    );

    const rotation = config.rotation ?? 0;
    const elevation = config.y ?? 0;

    if (rotation === 0 && elevation === 0) {
        return meshes;
    }

    // Центр вращения объекта
    const pivot = new TransformNode(
        `${config.id}_pivot`,
        scene
    );

    pivot.position.set(config.x, 0, config.z);
    pivot.computeWorldMatrix(true);

    // Сохраняем положение мешей относительно центра
    for (const mesh of meshes) {
        mesh.setParent(pivot);
    }

    // Поворачиваем весь объект
    pivot.rotation.y = rotation * Math.PI / 180;

    // Поднимаем объект над землёй
    pivot.position.y = elevation;

    return meshes;
}