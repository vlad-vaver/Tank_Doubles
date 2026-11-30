import { Room, Client } from "colyseus";
import { GameState } from "../schemas/GameState";
import { TankState } from "../schemas/TankState";
import { DriverInput, updateDriver } from "../controllers/driverController";
import { GunnerInput, updateGunner } from "../controllers/gunnerController";

export class TankRoom extends Room<GameState> {

    private roles = new Map<string, string>();

    private driverInput: DriverInput = {
        forward: false,
        backward: false,
        left: false,
        right: false
    };

    private lastDriverInput = 0;
    private gunnerInput: GunnerInput | null = null;
    private lastGunnerInput = 0;

    onCreate() {
        this.maxClients = 2;

        // Создаём состояние матча и танк
        this.setState(new GameState());

        const tank = new TankState();
        this.state.tanks.set("tank_1", tank);

        console.log("Tank created: tank_1");

        // Отправляем игроку его роль
        this.onMessage("requestRole", (client) => {
            const role = this.roles.get(client.sessionId);

            if (role) {
                client.send("role", role);
            }
        });

        // Принимаем команды водителя
        this.onMessage("driverInput", (client, input) => {

            if (this.roles.get(client.sessionId) !== "driver") {
                return;
            }

            if (!input || typeof input !== "object") {
                return;
            }

            this.driverInput = {
                forward: input.forward === true,
                backward: input.backward === true,
                left: input.left === true,
                right: input.right === true
            };

            this.lastDriverInput = Date.now();
        });

        // Принимаем команды наводчика
        this.onMessage("gunnerInput", (client, input) => {

            if (this.roles.get(client.sessionId) !== "gunner") {
                return;
            }

            if (
                !input ||
                !Number.isFinite(input.targetRotation) ||
                !Number.isFinite(input.targetElevation)
            ) {
                return;
            }

            this.gunnerInput = {
                targetRotation: input.targetRotation,
                targetElevation: input.targetElevation
            };

            this.lastGunnerInput = Date.now();
        });

        // Серверный цикл симуляции
        this.setSimulationInterval((deltaTime) => {

            const dt = Math.min(deltaTime / 1000, 0.1);

            // Сбрасываем команды при потере связи
            if (Date.now() - this.lastDriverInput > 500) {
                this.resetDriverInput();
            }

            if (Date.now() - this.lastGunnerInput > 500) {
                this.gunnerInput = null;
            }

            // Обновляем положение корпуса
            updateDriver(tank, this.driverInput, dt);

            // Обновляем башню и орудие
            if (this.gunnerInput) {
                updateGunner(tank, this.gunnerInput, dt);
            }

        }, 1000 / 30);

        console.log(`Room created: ${this.roomId}`);
    }

    onJoin(client: Client) {
        const role = Array.from(this.roles.values())
            .includes("driver") ? "gunner" : "driver";

        this.roles.set(client.sessionId, role);

        console.log(
            `Player joined: ${client.sessionId}, role: ${role}`
        );
    }

    onLeave(client: Client) {

        // Сбрасываем команды отключившегося игрока
        const role = this.roles.get(client.sessionId);

        if (role === "driver") {
            this.resetDriverInput();
        }

        if (role === "gunner") {
            this.gunnerInput = null;
        }

        this.roles.delete(client.sessionId);

        console.log(`Player left: ${client.sessionId}`);
    }

    private resetDriverInput(): void {
        this.driverInput = {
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