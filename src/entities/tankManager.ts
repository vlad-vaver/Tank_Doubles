import { Scene } from "@babylonjs/core";
import { Tank, createTank } from "./tank";
import { TankState } from "../network/connection";

interface ManagedTank {
    model: Tank;
    targetState: TankState;
}

export class TankManager {

    private tanks = new Map<string, ManagedTank>();

    constructor(private scene: Scene) { }

    // Создаём или обновляем танк
    updateState(tankId: string, state: TankState): void {

        let tank = this.tanks.get(tankId);

        if (!tank) {

            const model = createTank(this.scene);

            model.root.name = tankId;

            // Устанавливаем начальное положение
            model.root.position.x = state.x;
            model.root.position.z = state.z;
            model.root.rotation.y = state.hullRotation;
            model.turretPivot.rotation.y = state.turretRotation;
            model.gunPivot.rotation.x = -state.gunElevation;

            tank = {
                model,
                targetState: {
                    x: state.x,
                    z: state.z,
                    hullRotation: state.hullRotation,
                    turretRotation: state.turretRotation,
                    gunElevation: state.gunElevation,
                    speed: state.speed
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
            speed: state.speed
        };
    }

    // Получаем модель по идентификатору
    getTank(tankId: string): Tank | undefined {
        return this.tanks.get(tankId)?.model;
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