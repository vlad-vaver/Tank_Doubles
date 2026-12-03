import {
    Engine, Scene, Color4, FreeCamera, Vector3, MeshBuilder,
    HemisphericLight, StandardMaterial, Color3, DirectionalLight,
    AudioEngine, ShadowGenerator
} from "@babylonjs/core";
import "./style.css";
import { connectToRoom, SpottedTank, NetworkTankState } from "./network/connection";
import { ShellManager } from "./entities/shellManager";
import { TankManager } from "./entities/tankManager";
import { setupPlayerController } from "./controllers/playerController";
import { Room } from "colyseus.js";
import { MAP_SIZE, OBSTACLES } from "../shared/mapConfig";
import { TANK_MAX_HP } from "../shared/combatConfig";
import { drawMinimap } from "./ui/minimap";
import { AudioManager } from "./audio/audioManager";
import { playSonarEffect } from "./effects/sonarEffect";
import {
    createSmokeEffect,
    updateSmokeOpacity
} from "./effects/smokeEffect";
import { ParticleSystem } from "@babylonjs/core";
import { playMuzzleFlash } from "./effects/muzzleFlashEffect";

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const engine = new Engine(canvas, true, {
    audioEngine: true
});
const scene = new Scene(engine);
scene.clearColor = new Color4(0.65, 0.75, 0.85, 1);

// Камера до получения своего танка
const camera = new FreeCamera("waitingCamera", new Vector3(0, 30, -40), scene);
camera.setTarget(Vector3.Zero());
scene.activeCamera = camera;

for (const id of ["driverView", "gunnerCrosshair", "gunnerAimIndicator"]) {
    document.getElementById(id)!.style.display = "none";
}

// Создаём рассеянное освещение сцены
const light = new HemisphericLight(
    "ambientLight",
    new Vector3(0, 1, 0),
    scene
);

light.intensity = 0.8;

// Создаём поверхность карты размером 200 × 200 метров
const ground = MeshBuilder.CreateGround(
    "ground",
    { width: MAP_SIZE, height: MAP_SIZE },
    scene
);

// Задаём материал поверхности
const groundMaterial = new StandardMaterial("groundMaterial", scene);
groundMaterial.diffuseColor = new Color3(0.35, 0.4, 0.35);
groundMaterial.specularColor = Color3.Black();

ground.material = groundMaterial;

// Отладочная сетка на поверхности карты
const gridLines: Vector3[][] = [];

for (let i = -100; i <= 100; i += 5) {
    gridLines.push([
        new Vector3(i, 0.02, -100),
        new Vector3(i, 0.02, 100)
    ]);

    gridLines.push([
        new Vector3(-100, 0.02, i),
        new Vector3(100, 0.02, i)
    ]);
}

const grid = MeshBuilder.CreateLineSystem(
    "debugGrid",
    { lines: gridLines },
    scene
);

grid.color = new Color3(0.65, 0.65, 0.65);
grid.isPickable = false;

// Создаём направленный солнечный свет
const sun = new DirectionalLight(
    "sun",
    new Vector3(-1, -2, 1),
    scene
);

sun.intensity = 0.7;

// Границы глубины карты теней
sun.shadowMinZ = -200;
sun.shadowMaxZ = 200;

// Настраиваем динамические тени
const shadowGenerator = new ShadowGenerator(2048, sun);

shadowGenerator.usePercentageCloserFiltering = true;
shadowGenerator.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;

shadowGenerator.bias = 0.001;
shadowGenerator.normalBias = 0.1;

// Земля принимает тени
ground.receiveShadows = true;

// Общий материал препятствий
const obstacleMaterial = new StandardMaterial(
    "obstacleMaterial",
    scene
);

obstacleMaterial.diffuseColor = new Color3(0.6, 0.6, 0.6);

// Создаём препятствия из конфигурации карты
for (const config of OBSTACLES) {

    const obstacle = MeshBuilder.CreateBox(
        config.id,
        {
            width: config.width,
            height: config.height,
            depth: config.depth
        },
        scene
    );

    obstacle.position = new Vector3(
        config.x,
        config.height / 2,
        config.z
    );

    obstacle.material = obstacleMaterial;

    // Здания отбрасывают и принимают тени
    shadowGenerator.addShadowCaster(obstacle);
    obstacle.receiveShadows = true;
}

const tankManager = new TankManager(scene, shadowGenerator);
const audioManager = new AudioManager(scene);
// Разблокируем аудио после первого клика
window.addEventListener("pointerdown", () => {
    Engine.audioEngine?.unlock();
}, { once: true });
const shellManager = new ShellManager(scene);
// Активные визуальные эффекты дыма
const smokeEffects = new Map<string, ParticleSystem>();
// Храним серверное состояние перезарядки
const reloadByTank = new Map<string, NetworkTankState>();
let playerRole = "";
let playerTankId = "";
let gameRoom: Room | null = null;
let playerInitialized = false;
let battleFinished = false;
let spottedTanks: SpottedTank[] = [];
const minimap = document.getElementById("minimap") as HTMLCanvasElement;

// Отправляем запрос на повторный бой
document.getElementById("restartBattleButton")!
    .addEventListener("click", () => {
        if (!gameRoom || !battleFinished) return;

        gameRoom.send("restartBattle", {});
    });
const healthIndicator = document.getElementById("tankHealth")!;
const healthFill = document.getElementById("tankHealthFill")!;
const healthText = document.getElementById("tankHealthText")!;

// Обновляем индикатор прочности своего танка
scene.onBeforeRenderObservable.add(() => {
    const state = tankManager.getTankState(playerTankId);

    if (!gameRoom || !playerInitialized || !state) {
        healthIndicator.style.display = "none";
        return;
    }

    healthIndicator.style.display = "block";

    const ratio = Math.max(0, Math.min(1, state.hp / TANK_MAX_HP));

    healthFill.style.width = `${ratio * 100}%`;
    healthText.textContent = `${state.hp} / ${TANK_MAX_HP}`;

    // Меняем цвет в зависимости от прочности
    if (ratio > 0.5) {
        healthFill.style.background = "#559944";
    } else if (ratio > 0.25) {
        healthFill.style.background = "#e9a23b";
    } else {
        healthFill.style.background = "#cc3333";
    }
});

scene.onBeforeRenderObservable.add(() => {
    tankManager.update(engine.getDeltaTime() / 1000);
});

// Обновляем мини-карту механика-водителя
scene.onBeforeRenderObservable.add(() => {
    const state = tankManager.getTankState(playerTankId);

    if (
        !gameRoom ||
        !playerInitialized ||
        playerRole !== "driver" ||
        battleFinished ||
        !state
    ) {
        minimap.style.display = "none";
        return;
    }

    minimap.style.display = "block";

    drawMinimap(minimap, state, spottedTanks);
});

// Обновляем звук двигателя
scene.onBeforeRenderObservable.add(() => {

    const state = tankManager.getTankState(playerTankId);

    if (!gameRoom || !playerInitialized ||
        !state || state.hp <= 0 || battleFinished) {

        audioManager.stop("engine");
        return;
    }

    // Определяем интенсивность работы двигателя
    const speedRatio = Math.min(
        Math.abs(state.speed) / (40 / 3.6),
        1
    );

    // Громкость двигателя
    audioManager.setVolume("engine", 0.1 + speedRatio * 0.08);

    // Обороты двигателя
    audioManager.setPlaybackRate("engine", 0.3 + speedRatio * 0.7);

    // Воспроизведение без пространственной привязки
    audioManager.play("engine");
});

// Обновляем звуки двигателей противников
scene.onBeforeRenderObservable.add(() => {

    for (const tankId of tankManager.getTankIds()) {

        const state = tankManager.getTankState(tankId);
        const tank = tankManager.getTank(tankId);

        if (
            !gameRoom ||
            !playerInitialized ||
            battleFinished ||
            tankId === playerTankId ||
            !state ||
            !tank ||
            state.hp <= 0
        ) {
            audioManager.stopEnemyEngine(tankId);
            continue;
        }

        const speedRatio = Math.min(
            Math.abs(state.speed) / (40 / 3.6),
            1
        );

        audioManager.updateEnemyEngine(
            tankId,
            tank.root.position,
            speedRatio
        );
    }
});

// Храним предыдущие углы башен
const previousTurretRotations = new Map<string, number>();

// Обновляем звуки вращения башен
scene.onBeforeRenderObservable.add(() => {

    const deltaTime = Math.max(
        engine.getDeltaTime() / 1000,
        0.001
    );

    for (const tankId of tankManager.getTankIds()) {

        const tank = tankManager.getTank(tankId);
        const state = tankManager.getTankState(tankId);

        if (!tank || !state) continue;

        const rotation = tank.turretPivot.rotation.y;

        const previousRotation =
            previousTurretRotations.get(tankId) ?? rotation;

        const difference = rotation - previousRotation;

        // Учитываем переход через границу углов
        const angleDelta = Math.atan2(
            Math.sin(difference),
            Math.cos(difference)
        );

        const angularSpeed = Math.abs(angleDelta) / deltaTime;

        previousTurretRotations.set(tankId, rotation);

        const isRotating =
            gameRoom !== null &&
            playerInitialized &&
            !battleFinished &&
            state.hp > 0 &&
            angularSpeed > 0.02;

        audioManager.updateTurret(
            tankId,
            tank.root.position,
            tankId === playerTankId,
            isRotating,
            deltaTime
        );
    }
});

// Ждём роль, идентификатор, модель и подключение
function tryInitializePlayer(): void {
    if (playerInitialized || !gameRoom || !playerTankId) return;
    if (playerRole !== "driver" && playerRole !== "gunner") return;

    const tank = tankManager.getTank(playerTankId);
    if (!tank) return;

    playerInitialized = true;
    setupPlayerController(scene, canvas, tank, playerRole,
        () => gameRoom !== null && !battleFinished,
        (type, input) => gameRoom?.send(type, input),
        () => reloadByTank.get(playerTankId)
    );
    console.log("Player initialized:", playerTankId, playerRole);
}

engine.runRenderLoop(() => scene.render());
window.addEventListener("resize", () => engine.resize());

connectToRoom(
    (role) => {
        playerRole = role;
        tryInitializePlayer();
    },
    (state, tankId) => {
        // Воспроизводим звук завершения перезарядки
        const previousState = reloadByTank.get(tankId);

        if (
            playerInitialized &&
            gameRoom &&
            !battleFinished &&
            tankId === playerTankId &&
            state.hp > 0 &&
            previousState &&
            previousState.reloadRemaining > 0 &&
            state.reloadRemaining === 0
        ) {
            audioManager.stop("reload");
            audioManager.play("reload");
        }
        // Сохраняем серверное состояние танка
        reloadByTank.set(tankId, {
            ...state,
            hp: state.hp,
            reloadRemaining: state.reloadRemaining,
            reloadSequence: state.reloadSequence,
            reloadProgress: state.reloadProgress,
            reloadAttemptId: state.reloadAttemptId,
            reloadErrors: state.reloadErrors,

            // Сохраняем состояния способностей
            abilities: state.abilities,
            selectedAbility: state.selectedAbility,
            abilityProgress: state.abilityProgress,
            abilityErrors: state.abilityErrors,
            abilityAttemptId: state.abilityAttemptId
        });
        tankManager.updateState(tankId, state);
        tryInitializePlayer();
    },
    (tankId) => {
        playerTankId = tankId;
        tryInitializePlayer();
    },
    (shells) => {
        // Синхронизируем модели снарядов с сервером
        const activeIds = new Set<string>();
        shells.forEach((state, shellId) => {
            activeIds.add(shellId);
            shellManager.updateState(shellId, state, playerTankId);
        });
        shellManager.removeInactive(activeIds);
    },
    (winnerTankId, isBattleFinished) => {
        // Восстанавливаем управление при повторном бое
        if (!isBattleFinished) {
            if (battleFinished) {
                battleFinished = false;
                tankManager.snapToState();

                document.getElementById("battleResult")!
                    .style.display = "none";
            }

            return;
        }

        if (battleFinished) return;

        battleFinished = true;

        // Освобождаем курсор
        document.exitPointerLock();

        const result = document.getElementById("battleResult")!;
        const title = document.getElementById("battleResultTitle")!;
        const text = document.getElementById("battleResultText")!;

        // Определяем результат для своего экипажа
        if (!winnerTankId) {
            title.textContent = "НИЧЬЯ";
            title.style.color = "#cccccc";
            text.textContent = "Оба танка уничтожены";
        } else if (winnerTankId === playerTankId) {
            title.textContent = "ПОБЕДА";
            title.style.color = "#80ff80";
            text.textContent = "Танк противника уничтожен";
        } else {
            title.textContent = "ПОРАЖЕНИЕ";
            title.style.color = "#ff5555";
            text.textContent = "Ваш танк уничтожен";
        }

        result.style.display = "flex";
    },
    (tanks) => {
        spottedTanks = tanks;
    },
    (hit) => {
        shellManager.playHit(hit.x, hit.y, hit.z);
    },
    (position) => {
        audioManager.playSpatial(
            "destruction",
            new Vector3(position.x, position.y, position.z),
            0.7
        );
    },
    (event) => {
        console.log("Ability activated:", event);

        if (event.abilityId === "sonar") {
            playSonarEffect(scene, event.x, event.z);
        }
    },
    (zones) => {

        // Создаём и обновляем эффекты дымовых зон
        zones.forEach((zone, id) => {

            let effect = smokeEffects.get(id);

            if (!effect) {
                effect = createSmokeEffect(scene, zone.x, zone.z);
                smokeEffects.set(id, effect);
            }

            // Обновляем прозрачность дыма
            updateSmokeOpacity(effect, zone.remainingTime);
        });

        // Удаляем завершившиеся дымовые зоны
        for (const [id, effect] of smokeEffects) {

            if (zones.has(id)) continue;

            effect.dispose();
            smokeEffects.delete(id);
        }
    },

    (event) => {

        const tank = tankManager.getTank(event.tankId);

        if (tank) {
            playMuzzleFlash(scene, tank);
        }
    }

).then((room) => {
    gameRoom = room;
    room.onLeave(() => {
        gameRoom = null;
        reloadByTank.clear();
        spottedTanks = [];
        shellManager.removeInactive(new Set<string>());
        smokeEffects.forEach(effect => effect.dispose());
        smokeEffects.clear();
        playerRole = "";
        playerTankId = "";
        document.exitPointerLock();
    });
    tryInitializePlayer();
}).catch(error => console.error("Connection failed:", error));


