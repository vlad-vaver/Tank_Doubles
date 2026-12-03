import { Room, Client } from "colyseus";
import { GameState } from "../schemas/GameState";
import { TankState } from "../schemas/TankState";
import { updateDriver } from "../controllers/driverController";
import { updateGunner } from "../controllers/gunnerController";
import { CrewMember, CrewRole } from "../types/CrewMember";
import { createShell, updateShell } from "../controllers/combatController";
import { ShellRuntime } from "../types/ShellRuntime";
import { SHELL_LIFETIME, RELOAD_SEQUENCE_LENGTH, RELOAD_KEY_COUNT, SHELL_DAMAGE, TANK_MAX_HP } from "../../shared/combatConfig";
import { findShellHit } from "../physics/shellCollision";
import { TankControls } from "../types/TankControls";
import {
    collidesWithObstacles,
    collidesWithTank,
    collidesWithMapBoundary
} from "../physics/collision";
import { TANK_SPAWNS } from "../../shared/mapConfig";
import { canSpot } from "../controllers/spottingController";
import { SpottedTank } from "../types/SpottedTank";
import { SPOTTING_DURATION } from "../../shared/spottingConfig";
import {
    selectAbility,
    cancelAbility,
    processAbilityInput,
    updateAbilities,
    resetAbilities
} from "../controllers/abilityController";
import { ABILITIES, AbilityId } from "../../shared/abilityConfig";
import {
    createSmokeZone,
    updateSmokeZones
} from "../controllers/smokeController";

export class TankRoom extends Room<GameState> {

    private crewMembers = new Map<string, CrewMember>();
    private tankControls = new Map<string, TankControls>();

    private shellRuntime = new Map<string, ShellRuntime>();
    private spottedTanks = new Map<string, Map<string, SpottedTank>>();
    private nextShellId = 0;

    private nextSmokeId = 0;


    onCreate() {
        this.maxClients = 4;
        this.setState(new GameState());

        // Создаём два танка
        for (const spawn of TANK_SPAWNS) {
            this.createTank(spawn.id, spawn.x, spawn.z, spawn.rotation);
        }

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

        // Принимаем команду выстрела только от наводчика
        this.onMessage("shoot", (client) => {
            if (this.state.battleFinished) return;
            const member = this.crewMembers.get(client.sessionId);
            if (!member || member.role !== "gunner") return;

            const tank = this.state.tanks.get(member.tankId);
            if (!tank || tank.hp <= 0) return;

            // Запрещаем выстрел во время перезарядки
            if (tank.reloadRemaining > 0) return;

            // Запускаем перезарядку
            tank.reloadRemaining = 1;
            tank.reloadSequence = Array.from(
                { length: RELOAD_SEQUENCE_LENGTH },
                () => String(1 + Math.floor(Math.random() * RELOAD_KEY_COUNT))
            ).join("");
            tank.reloadProgress = 0;
            tank.reloadErrors = 0;
            tank.reloadAttemptId++;

            const shellId = String(++this.nextShellId);
            this.state.shells.set(shellId, createShell(tank, member.tankId));
            this.shellRuntime.set(shellId, { lifetime: SHELL_LIFETIME });
            // Сообщаем всем игрокам о выстреле
            this.broadcast("shotFired", {
                tankId: member.tankId
            });
        });

        // Проверяем нажатия водителя при перезарядке
        this.onMessage("reloadInput", (client, input) => {
            if (this.state.battleFinished) return;
            const member = this.crewMembers.get(client.sessionId);
            if (!member || member.role !== "driver") return;

            const tank = this.state.tanks.get(member.tankId);
            if (!tank || tank.hp <= 0 || tank.reloadRemaining === 0) return;
            if (!input || input.attemptId !== tank.reloadAttemptId) return;
            if (!Number.isInteger(input.key) || input.key < 1 ||
                input.key > RELOAD_KEY_COUNT) return;

            if (String(input.key) !== tank.reloadSequence[tank.reloadProgress]) {
                tank.reloadProgress = 0;
                tank.reloadErrors++;
                return;
            }

            tank.reloadProgress++;
            if (tank.reloadProgress === RELOAD_SEQUENCE_LENGTH) {
                tank.reloadRemaining = 0;
                tank.reloadSequence = "";
            }
        });

        // Принимаем запрос на выбор способности
        this.onMessage("selectAbility", (client, input) => {

            const tank = this.getAbilityTank(client);
            if (!tank || !input) return;

            if (
                typeof input.abilityId !== "string" ||
                !Object.prototype.hasOwnProperty.call(
                    ABILITIES, input.abilityId
                )
            ) return;

            selectAbility(tank, input.abilityId as AbilityId);
        });

        // Принимаем цифры комбинации
        this.onMessage("abilityInput", (client, input) => {

            const tank = this.getAbilityTank(client);
            if (!tank || !input) return;

            const abilityId = processAbilityInput(
                tank,
                input.key,
                input.attemptId
            );

            if (!abilityId) return;

            // Создаём дымовую зону при активации способности
            if (abilityId === "smoke") {

                const smokeId = String(++this.nextSmokeId);

                this.state.smokeZones.set(
                    smokeId,
                    createSmokeZone(tank.x, tank.z)
                );
            }

            // Сообщаем всем игрокам об активации
            this.broadcast("abilityActivated", {
                abilityId,
                x: tank.x,
                z: tank.z
            });

            console.log(`Ability activated: ${abilityId}`);
        });

        // Принимаем запрос на отмену комбинации
        this.onMessage("cancelAbility", (client, input) => {

            const tank = this.getAbilityTank(client);
            if (!tank || !input || !tank.selectedAbility) return;
            if (input.attemptId !== tank.abilityAttemptId) return;

            cancelAbility(tank);
        });

        // Принимаем запрос на повторный бой
        this.onMessage("restartBattle", (client) => {
            if (!this.crewMembers.has(client.sessionId)) return;
            if (!this.state.battleFinished) return;

            this.restartBattle();
        });

        // Обновляем все танки
        this.setSimulationInterval((deltaTime) => {

            if (this.state.battleFinished) return;

            const dt = Math.min(deltaTime / 1000, 0.1);
            const now = Date.now();

            this.state.tanks.forEach((tank, tankId) => {
                // Обновляем кулдауны и активные эффекты
                updateAbilities(tank, dt);
                // Отключаем управление уничтоженным танком
                if (tank.hp <= 0) {
                    tank.speed = 0;
                    return;
                }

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

            this.updateShells(dt);
            updateSmokeZones(this.state.smokeZones, dt);
            this.updateSpotting();
            this.sendSpottedTanks();
            this.checkBattleResult();

        }, 1000 / 30);

        console.log(`Room created: ${this.roomId}`);
    }

    // Проверяем право игрока использовать способности
    private getAbilityTank(client: Client): TankState | null {

        if (this.state.battleFinished) return null;

        const member = this.crewMembers.get(client.sessionId);

        if (!member || member.role !== "gunner") return null;

        const tank = this.state.tanks.get(member.tankId);

        if (!tank || tank.hp <= 0) return null;

        return tank;
    }

    // Обновляем информацию об обнаруженных противниках
    private updateSpotting(): void {
        const now = Date.now();

        this.state.tanks.forEach((observer, observerId) => {
            let spotted = this.spottedTanks.get(observerId);

            if (!spotted) {
                spotted = new Map<string, SpottedTank>();
                this.spottedTanks.set(observerId, spotted);
            }

            const visibleTanks = spotted;

            this.state.tanks.forEach((target, targetId) => {
                if (observerId === targetId) return;

                if (canSpot(observer, target, this.state.smokeZones)) {
                    visibleTanks.set(targetId, {
                        x: target.x,
                        z: target.z,
                        lastSeen: now
                    });
                }
            });

            // Удаляем устаревшие отметки
            for (const [targetId, target] of visibleTanks) {
                if (now - target.lastSeen >= SPOTTING_DURATION * 1000) {
                    visibleTanks.delete(targetId);
                }
            }
        });
    }

    // Передаём обнаруженные позиции только водителям
    private sendSpottedTanks(): void {
        for (const client of this.clients) {
            const member = this.crewMembers.get(client.sessionId);

            if (!member || member.role !== "driver") continue;

            const tank = this.state.tanks.get(member.tankId);
            const sonar = tank?.abilities.get("sonar");

            const enemies: { tankId: string; x: number; z: number }[] = [];

            // Проверяем активность сонара
            const sonarActive =
                tank !== undefined &&
                tank.hp > 0 &&
                sonar !== undefined &&
                sonar.activeRemaining > 0;

            if (sonarActive) {

                // Передаём актуальные позиции всех живых противников
                this.state.tanks.forEach((target, targetId) => {

                    if (targetId === member.tankId) return;
                    if (target.hp <= 0) return;

                    enemies.push({
                        tankId: targetId,
                        x: target.x,
                        z: target.z
                    });
                });

            } else {

                // Используем стандартную систему обнаружения
                const spotted = this.spottedTanks.get(member.tankId);

                spotted?.forEach((target, tankId) => {
                    enemies.push({
                        tankId,
                        x: target.x,
                        z: target.z
                    });
                });
            }

            client.send("spottedTanks", enemies);
        }
    }

    // Перезапускаем бой с сохранением экипажей
    private restartBattle(): void {
        this.state.smokeZones.clear();
        this.spottedTanks.clear();
        this.sendSpottedTanks();
        this.state.shells.clear();
        this.shellRuntime.clear();

        this.state.tanks.forEach((tank, tankId) => {
            // Восстанавливаем стартовое положение
            const spawn = TANK_SPAWNS.find(spawn => spawn.id === tankId);
            if (!spawn) return;

            tank.x = spawn.x;
            tank.z = spawn.z;
            tank.hullRotation = spawn.rotation;

            // Восстанавливаем состояние танка
            tank.turretRotation = 0;
            tank.gunElevation = 0;
            tank.speed = 0;
            tank.hp = TANK_MAX_HP;
            tank.reloadRemaining = 0;
            tank.reloadSequence = "";
            tank.reloadProgress = 0;
            tank.reloadErrors = 0;
            resetAbilities(tank);

            // Сбрасываем команды управления
            const controls = this.tankControls.get(tankId);

            if (controls) {
                this.resetDriverInput(controls);
                controls.gunnerInput = null;
                controls.lastDriverInput = 0;
                controls.lastGunnerInput = 0;
            }
        });

        this.state.winnerTankId = "";
        this.state.battleFinished = false;

        console.log("Battle restarted");
    }

    // Проверяем условие завершения боя
    private checkBattleResult(): void {
        const aliveTanks: string[] = [];

        this.state.tanks.forEach((tank, tankId) => {
            if (tank.hp > 0) {
                aliveTanks.push(tankId);
            }
        });

        if (aliveTanks.length > 1) return;

        this.state.battleFinished = true;
        this.state.winnerTankId = aliveTanks[0] ?? "";

        // Останавливаем танки
        this.state.tanks.forEach(tank => {
            tank.speed = 0;
        });

        // Удаляем оставшиеся снаряды
        this.state.shells.clear();
        this.shellRuntime.clear();

        console.log(`Battle finished. Winner: ${this.state.winnerTankId || "Draw"}`);
    }

    // Обновляем снаряды и проверяем попадания
    private updateShells(dt: number): void {
        for (const [shellId, runtime] of this.shellRuntime) {
            const shell = this.state.shells.get(shellId);
            if (!shell || runtime.lifetime <= 0) {
                this.state.shells.delete(shellId);
                this.shellRuntime.delete(shellId);
                continue;
            }

            const step = Math.min(dt, runtime.lifetime);
            const start = { x: shell.x, y: shell.y, z: shell.z };
            updateShell(shell, step);
            runtime.lifetime -= step;

            const hit = findShellHit(start, shell, shell.ownerTankId, this.state.tanks);
            if (hit) {
                // Отправляем точку попадания всем игрокам
                this.broadcast("shellHit", {
                    x: start.x + (shell.x - start.x) * hit.t,
                    y: start.y + (shell.y - start.y) * hit.t,
                    z: start.z + (shell.z - start.z) * hit.t
                });
                if (hit.kind === "tank") {
                    const target = this.state.tanks.get(hit.tankId);

                    if (target) {
                        // Наносим урон танку
                        const previousHp = target.hp;
                        target.hp = Math.max(0, target.hp - SHELL_DAMAGE);

                        // Отправляем событие уничтожения танка
                        if (previousHp > 0 && target.hp === 0) {
                            // Отключаем способности уничтоженного танка
                            cancelAbility(target);

                            target.abilities.forEach(ability => {
                                ability.activeRemaining = 0;
                            });
                            this.broadcast("tankDestroyed", {
                                x: target.x,
                                y: 1,
                                z: target.z
                            });
                        }

                        console.log(`${hit.tankId} received ${SHELL_DAMAGE} damage. HP: ${target.hp}`);
                    }
                } else {
                    console.log(`Shell ${shellId} hit: ${hit.kind}`);
                }
            }
            if (hit || runtime.lifetime <= 0) {
                this.state.shells.delete(shellId);
                this.shellRuntime.delete(shellId);
            }
        }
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

                    const tank = this.state.tanks.get(member.tankId);

                    if (tank) {
                        cancelAbility(tank);
                    }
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