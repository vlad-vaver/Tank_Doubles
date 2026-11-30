import { Room, Client } from "colyseus";
import { GameState } from "../schemas/GameState";
import { TankState } from "../schemas/TankState";
import { updateDriver } from "../controllers/driverController";
import { updateGunner } from "../controllers/gunnerController";
import { CrewMember, CrewRole } from "../types/CrewMember";
import { TankControls } from "../types/TankControls";
import {
    collidesWithObstacles,
    collidesWithTank,
    collidesWithMapBoundary
} from "../physics/collision";

export class TankRoom extends Room<GameState> {

    private crewMembers = new Map<string, CrewMember>();
    private tankControls = new Map<string, TankControls>();

    onCreate() {
        this.maxClients = 4;
        this.setState(new GameState());

        // Создаём два танка
        this.createTank("tank_1", -20, 0, Math.PI / 2);
        this.createTank("tank_2", 20, 0, -Math.PI / 2);

        // Отправляем игроку его роль и танк
        this.onMessage("requestRole", (client) => {
            const member = this.crewMembers.get(client.sessionId);

            if (member) {
                client.send("role", member.role);
                client.send("tankId", member.tankId);
            }
        });

        // Принимаем команды водителя
        this.onMessage("driverInput", (client, input) => {

            const member = this.crewMembers.get(client.sessionId);

            if (!member || member.role !== "driver") return;
            if (!input || typeof input !== "object") return;

            const controls = this.tankControls.get(member.tankId);
            if (!controls) return;

            controls.driverInput = {
                forward: input.forward === true,
                backward: input.backward === true,
                left: input.left === true,
                right: input.right === true
            };

            controls.lastDriverInput = Date.now();
        });

        // Принимаем команды наводчика
        this.onMessage("gunnerInput", (client, input) => {

            const member = this.crewMembers.get(client.sessionId);

            if (!member || member.role !== "gunner") return;

            if (
                !input ||
                !Number.isFinite(input.targetRotation) ||
                !Number.isFinite(input.targetElevation)
            ) {
                return;
            }

            const controls = this.tankControls.get(member.tankId);
            if (!controls) return;

            controls.gunnerInput = {
                targetRotation: input.targetRotation,
                targetElevation: input.targetElevation
            };

            controls.lastGunnerInput = Date.now();
        });

        // Обновляем все танки
        this.setSimulationInterval((deltaTime) => {

            const dt = Math.min(deltaTime / 1000, 0.1);
            const now = Date.now();

            this.state.tanks.forEach((tank, tankId) => {

                const controls = this.tankControls.get(tankId);
                if (!controls) return;

                // Сбрасываем устаревшие команды
                if (now - controls.lastDriverInput > 500) {
                    this.resetDriverInput(controls);
                }

                if (now - controls.lastGunnerInput > 500) {
                    controls.gunnerInput = null;
                }

                // Запоминаем положение корпуса до перемещения
                const previousX = tank.x;
                const previousZ = tank.z;
                const previousRotation = tank.hullRotation;

                // Рассчитываем движение корпуса
                updateDriver(tank, controls.driverInput, dt);

                // Проверяем столкновения с другими танками
                let tankCollision = false;

                this.state.tanks.forEach((otherTank, otherTankId) => {

                    if (otherTankId === tankId) return;

                    if (collidesWithTank(tank, otherTank)) {
                        tankCollision = true;
                    }
                });

                // Отменяем движение при любом столкновении
                if (
                    collidesWithObstacles(tank) ||
                    tankCollision ||
                    collidesWithMapBoundary(tank)
                ) {
                    tank.x = previousX;
                    tank.z = previousZ;
                    tank.hullRotation = previousRotation;
                    tank.speed = 0;
                }

                // Обновляем положение башни и орудия
                if (controls.gunnerInput) {
                    updateGunner(tank, controls.gunnerInput, dt);
                }
            });

        }, 1000 / 30);

        console.log(`Room created: ${this.roomId}`);
    }

    // Создаём танк и его состояние управления
    private createTank(
        tankId: string,
        x: number,
        z: number,
        rotation: number
    ): void {

        const tank = new TankState();

        tank.x = x;
        tank.z = z;
        tank.hullRotation = rotation;

        this.state.tanks.set(tankId, tank);

        this.tankControls.set(tankId, {
            driverInput: {
                forward: false,
                backward: false,
                left: false,
                right: false
            },
            gunnerInput: null,
            lastDriverInput: 0,
            lastGunnerInput: 0
        });

        console.log(`Tank created: ${tankId}`);
    }

    // Назначаем свободное место в экипаже
    onJoin(client: Client) {

        const roles: CrewRole[] = ["driver", "gunner"];

        for (const tankId of this.state.tanks.keys()) {
            for (const role of roles) {

                const occupied = Array.from(
                    this.crewMembers.values()
                ).some(member =>
                    member.tankId === tankId &&
                    member.role === role
                );

                if (!occupied) {

                    this.crewMembers.set(client.sessionId, {
                        tankId,
                        role
                    });

                    console.log(
                        `Player joined: ${client.sessionId}, ` +
                        `tank: ${tankId}, role: ${role}`
                    );

                    return;
                }
            }
        }
    }

    onLeave(client: Client) {

        const member = this.crewMembers.get(client.sessionId);

        if (member) {

            const controls = this.tankControls.get(member.tankId);

            if (controls) {
                if (member.role === "driver") {
                    this.resetDriverInput(controls);
                }

                if (member.role === "gunner") {
                    controls.gunnerInput = null;
                }
            }
        }

        this.crewMembers.delete(client.sessionId);

        console.log(`Player left: ${client.sessionId}`);
    }

    private resetDriverInput(controls: TankControls): void {
        controls.driverInput = {
            forward: false,
            backward: false,
            left: false,
            right: false
        };
    }

    onDispose() {
        console.log(`Room disposed: ${this.roomId}`);
    }
}