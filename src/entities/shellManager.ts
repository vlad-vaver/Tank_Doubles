import {
    Scene,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    Color3
} from "@babylonjs/core";

import { SHELL_DIAMETER } from "../../shared/combatConfig";

interface ShellPosition {
    x: number;
    y: number;
    z: number;
}

export class ShellManager {

    private shells = new Map<string, Mesh>();
    private material: StandardMaterial;

    constructor(private scene: Scene) {

        // Общий материал снарядов
        this.material = new StandardMaterial(
            "shellMaterial",
            scene
        );

        this.material.emissiveColor = new Color3(1, 0.7, 0.1);
        this.material.disableLighting = true;
    }

    // Создаём или обновляем модель снаряда
    updateState(shellId: string, state: ShellPosition): void {

        let shell = this.shells.get(shellId);

        if (!shell) {

            shell = MeshBuilder.CreateSphere(
                shellId,
                {
                    diameter: SHELL_DIAMETER,
                    segments: 8
                },
                this.scene
            );

            shell.material = this.material;
            shell.isPickable = false;

            this.shells.set(shellId, shell);
        }

        shell.position.set(state.x, state.y, state.z);
    }

    // Удаляем неактивные снаряды
    removeInactive(activeIds: Set<string>): void {

        for (const [shellId, shell] of this.shells) {

            if (!activeIds.has(shellId)) {
                shell.dispose();
                this.shells.delete(shellId);
            }
        }
    }
}