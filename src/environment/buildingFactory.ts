import {
    Scene,
    Mesh,
    MeshBuilder,
    StandardMaterial
} from "@babylonjs/core";

import { ObstacleConfig } from "../../shared/mapConfig";

import { createWarehouse } from "./warehouse";
import { createFactory } from "./factory";
import { createGarage } from "./garage";
import { createContainer } from "./container";
import { createRuinedBuilding } from "./ruinedBuilding";
import { createBarrier } from "./barrier";

// Создаём объект окружения по его типу
export function createBuilding(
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