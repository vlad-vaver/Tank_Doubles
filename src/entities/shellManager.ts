import {
    Scene,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    Color3,
    Sound,
    Vector3
} from "@babylonjs/core";

import { SHELL_DIAMETER } from "../../shared/combatConfig";

interface ShellPosition {
    x: number;
    y: number;
    z: number;
    ownerTankId: string;
}

export class ShellManager {

    private shells = new Map<string, Mesh>();
    private material: StandardMaterial;
    private shotSound: Sound;
    private hitSound: Sound;

    constructor(private scene: Scene) {

        // Загружаем общий ресурс звука выстрела
        this.shotSound = new Sound("shotTemplate", "/sounds/shot.mp3", scene, null, {
            autoplay: false,
            loop: false
        });

        // Загружаем звук попадания
        this.hitSound = new Sound(
            "hitTemplate",
            "/sounds/hit.mp3",
            scene,
            null,
            {
                autoplay: false,
                loop: false
            }
        );

        // Общий материал снарядов
        this.material = new StandardMaterial(
            "shellMaterial",
            scene
        );

        this.material.emissiveColor = new Color3(1, 0.7, 0.1);
        this.material.disableLighting = true;
    }

    // Создаём или обновляем модель снаряда
    updateState(shellId: string, state: ShellPosition, playerTankId = ""): void {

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

            if (playerTankId) {
                this.playShot(state, playerTankId);
            }
        }

        shell.position.set(state.x, state.y, state.z);
    }

    // Создаём независимый источник для каждого выстрела
    private playShot(state: ShellPosition, playerTankId: string): void {
        const buffer = this.shotSound.getAudioBuffer();
        if (!buffer) return;

        const isOwnTank = state.ownerTankId === playerTankId;
        const position = new Vector3(state.x, state.y, state.z);
        const sound = new Sound("shot", buffer, this.scene, null, {
            autoplay: false,
            loop: false,
            spatialSound: !isOwnTank,
            distanceModel: "linear",
            maxDistance: 150,
            refDistance: 5,
            volume: 0.4
        });

        if (!isOwnTank) sound.setPosition(position);
        sound.onEndedObservable.addOnce(() => sound.dispose());
        sound.play();
    }

    // Воспроизводим пространственный звук попадания
    playHit(x: number, y: number, z: number): void {
        const buffer = this.hitSound.getAudioBuffer();
        if (!buffer) return;

        const sound = new Sound("hit", buffer, this.scene, null, {
            autoplay: false,
            loop: false,
            spatialSound: true,
            distanceModel: "linear",
            maxDistance: 150,
            refDistance: 5,
            volume: 0.5
        });

        sound.setPosition(new Vector3(x, y, z));
        sound.onEndedObservable.addOnce(() => sound.dispose());
        sound.play();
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