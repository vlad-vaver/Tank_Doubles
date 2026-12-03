import { Scene, ShadowGenerator } from "@babylonjs/core";
import { Tank, createTank } from "./tank";
import { TankState } from "../network/connection";
import { Color3, StandardMaterial } from "@babylonjs/core";

interface ManagedTank {
    model: Tank;
    targetState: TankState;
    originalColors: Map<StandardMaterial, Color3>;
    isDestroyed: boolean;
}

export class TankManager {

    private tanks = new Map<string, ManagedTank>();

    constructor(
        private scene: Scene,
        private shadowGenerator: ShadowGenerator
    ) { }

    // Создаём или обновляем танк
    updateState(tankId: string, state: TankState): void {

        let tank = this.tanks.get(tankId);

        if (!tank) {

            const model = createTank(this.scene);
            // Сохраняем оригинальные цвета материалов
            const originalColors = new Map<StandardMaterial, Color3>();
            for (const mesh of model.root.getChildMeshes()) {
                if (mesh.material instanceof StandardMaterial) {
                    originalColors.set(mesh.material, mesh.material.diffuseColor.clone());
                }
            }
            // Подключаем все части танка к системе теней
            for (const mesh of model.root.getChildMeshes()) {
                this.shadowGenerator.addShadowCaster(mesh, false);
                mesh.receiveShadows = true;
            }

            model.root.name = tankId;

            // Устанавливаем начальное положение
            model.root.position.x = state.x;
            model.root.position.z = state.z;
            model.root.rotation.y = state.hullRotation;
            model.turretPivot.rotation.y = state.turretRotation;
            model.gunPivot.rotation.x = -state.gunElevation;

            tank = {
                model,
                originalColors,
                isDestroyed: false,
                targetState: {
                    x: state.x,
                    z: state.z,
                    hullRotation: state.hullRotation,
                    turretRotation: state.turretRotation,
                    gunElevation: state.gunElevation,
                    speed: state.speed,
                    reloadRemaining: state.reloadRemaining,
                    hp: state.hp
                }
            };

            this.tanks.set(tankId, tank);
        }

        // Сохраняем полученное состояние
        tank.targetState = {
            x: state.x,
            z: state.z,
            hullRotation: state.hullRotation,
            turretRotation: state.turretRotation,
            gunElevation: state.gunElevation,
            speed: state.speed,
            reloadRemaining: state.reloadRemaining,
            hp: state.hp
        };
        // Обновляем материалы при уничтожении или возрождении
        const isDestroyed = state.hp <= 0;
        if (tank.isDestroyed !== isDestroyed) {
            tank.isDestroyed = isDestroyed;
            for (const [material, originalColor] of tank.originalColors) {
                material.diffuseColor.copyFrom(
                    isDestroyed ? originalColor.scale(0.3) : originalColor
                );
            }
        }
    }

    // Возвращаем актуальное состояние танка
    getTankState(tankId: string): TankState | undefined {
        return this.tanks.get(tankId)?.targetState;
    }

    // Получаем модель по идентификатору
    getTank(tankId: string): Tank | undefined {
        return this.tanks.get(tankId)?.model;
    }

    // Получаем идентификаторы всех танков
    getTankIds(): string[] {
        return Array.from(this.tanks.keys());
    }

    // Мгновенно устанавливаем серверные позиции танков
    snapToState(): void {
        for (const tank of this.tanks.values()) {
            const model = tank.model;
            const state = tank.targetState;

            model.root.position.x = state.x;
            model.root.position.z = state.z;
            model.root.rotation.y = state.hullRotation;
            model.turretPivot.rotation.y = state.turretRotation;
            model.gunPivot.rotation.x = -state.gunElevation;
        }
    }

    // Сглаживаем движение всех танков
    update(deltaTime: number): void {

        const factor = 1 - Math.exp(-20 * deltaTime);

        for (const tank of this.tanks.values()) {

            const model = tank.model;
            const target = tank.targetState;

            model.root.position.x +=
                (target.x - model.root.position.x) * factor;

            model.root.position.z +=
                (target.z - model.root.position.z) * factor;

            model.root.rotation.y = this.lerpAngle(
                model.root.rotation.y,
                target.hullRotation,
                factor
            );

            model.turretPivot.rotation.y = this.lerpAngle(
                model.turretPivot.rotation.y,
                target.turretRotation,
                factor
            );

            model.gunPivot.rotation.x = this.lerpAngle(
                model.gunPivot.rotation.x,
                -target.gunElevation,
                factor
            );
        }
    }

    // Сглаживаем углы по кратчайшему направлению
    private lerpAngle(
        current: number,
        target: number,
        factor: number
    ): number {

        const difference = target - current;

        return current + Math.atan2(
            Math.sin(difference),
            Math.cos(difference)
        ) * factor;
    }
}