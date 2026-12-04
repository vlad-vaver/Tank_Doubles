import {
    Engine, Scene, Color4, FreeCamera, Vector3, HemisphericLight, StandardMaterial, Color3, DirectionalLight,
    AudioEngine, ShadowGenerator
} from "@babylonjs/core";
import "./style.css";
import {
    connectToRoom,
    getAvailableRooms,
    SpottedTank,
    NetworkTankState,
    RoomConnectionOptions
} from "./network/connection";
import { ShellManager } from "./entities/shellManager";
import { TankManager } from "./entities/tankManager";
import { setupPlayerController } from "./controllers/playerController";
import { Room } from "colyseus.js";
import { OBSTACLES } from "../shared/mapConfig";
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
import { createBuilding } from "./environment/buildingFactory";
import { createTerrain } from "./environment/terrain";
import { createMapBoundary } from "./environment/mapBoundary";
import { createSky } from "./environment/sky";
import {
    updateCrewLobby,
    setCrewLobbyVisible,
    setupCrewLobby
} from "./ui/crewLobby";

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const engine = new Engine(canvas, true, {
    audioEngine: true
});
const scene = new Scene(engine);
scene.clearColor = new Color4(0.65, 0.75, 0.85, 1);

// Создаём небосвод
createSky(scene);

// Атмосферная дымка
scene.fogMode = Scene.FOGMODE_LINEAR;

scene.fogColor = new Color3(0.78, 0.84, 0.88);

scene.fogStart = 100;
scene.fogEnd = 300;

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

light.intensity = 0.85;
light.diffuse = new Color3(0.82, 0.89, 1.0);
light.groundColor = new Color3(0.65, 0.62, 0.57);
light.specular = Color3.Black();

// Создаём террейн
createTerrain(scene);

// Создаём направленный солнечный свет
const sun = new DirectionalLight(
    "sun",
    new Vector3(-1, -1.3, 0.7),
    scene
);

sun.intensity = 1.05;
sun.diffuse = new Color3(1.0, 0.92, 0.78);

// Границы глубины карты теней
sun.shadowMinZ = -200;
sun.shadowMaxZ = 200;

// Настраиваем динамические тени
const shadowGenerator = new ShadowGenerator(2048, sun);

shadowGenerator.usePercentageCloserFiltering = true;
shadowGenerator.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;

shadowGenerator.bias = 0.001;
shadowGenerator.normalBias = 0.1;

// Ограждение игровой зоны
const boundaryMeshes = createMapBoundary(scene);

for (const mesh of boundaryMeshes) {
    shadowGenerator.addShadowCaster(mesh);
}

// Общий материал препятствий
const obstacleMaterial = new StandardMaterial(
    "obstacleMaterial",
    scene
);

obstacleMaterial.diffuseColor = new Color3(0.6, 0.6, 0.6);

// Создаём объекты окружения
for (const config of OBSTACLES) {

    const meshes = createBuilding(
        scene,
        config,
        obstacleMaterial
    );

    for (const mesh of meshes) {

        shadowGenerator.addShadowCaster(mesh);
        mesh.receiveShadows = true;
    }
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
let battleStarted = false;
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
    if (!battleStarted || playerInitialized ||
        !gameRoom || !playerTankId) return;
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

// Элементы главного меню
const mainMenu = document.getElementById("mainMenu")!;
const loginForm = document.getElementById("loginForm")!;
const playerNameInput = document.getElementById(
    "playerName"
) as HTMLInputElement;

const loginButton = document.getElementById(
    "loginButton"
) as HTMLButtonElement;

const loginStatus = document.getElementById("loginStatus")!;

// Элементы лобби
const roomLobby = document.getElementById("roomLobby")!;
const roomList = document.getElementById("roomList")!;
const lobbyStatus = document.getElementById("lobbyStatus")!;
// Элементы создания комнаты
const createRoomForm = document.getElementById("createRoomForm")!;

const roomNameInput = document.getElementById(
    "roomNameInput"
) as HTMLInputElement;

const createRoomButton = document.getElementById(
    "createRoomButton"
) as HTMLButtonElement;

let isJoiningRoom = false;

// Отправляем серверу выбранное место
setupCrewLobby(
    (tankId, role) => {

        if (!gameRoom) return;

        gameRoom.send("selectCrewSlot", {
            tankId,
            role
        });
    },
    (isReady) => {

        if (!gameRoom) return;

        gameRoom.send("setReady", {
            isReady
        });
    },
    () => {

        if (!gameRoom) return;

        gameRoom.send("startBattle");
    }
);

// Создаём комнату после отправки формы
createRoomForm.addEventListener("submit", (event) => {

    event.preventDefault();

    const playerName = playerNameInput.value.trim();
    const roomName = roomNameInput.value.trim();

    if (!playerName || !roomName || isJoiningRoom || gameRoom) return;

    joinBattle(playerName, {
        mode: "create",
        roomName
    });
});
const lobbyPlayerName = document.getElementById("lobbyPlayerName")!;

let isRefreshingRooms = false;

// Обновляем список игровых комнат
async function refreshRoomList(): Promise<void> {

    if (roomLobby.hidden || isRefreshingRooms || isJoiningRoom) return;

    isRefreshingRooms = true;

    try {

        const rooms = await getAvailableRooms();

        if (roomLobby.hidden || isJoiningRoom) return;

        roomList.replaceChildren();

        for (const room of rooms) {

            const row = document.createElement("div");
            row.className = "roomRow";

            const name = document.createElement("div");
            name.className = "roomName";
            name.textContent =
                room.metadata?.roomName || `Комната ${room.roomId}`;

            const players = document.createElement("div");
            players.className = "roomPlayers";
            players.textContent = `${room.clients} / ${room.maxClients}`;

            // Кнопка подключения к комнате
            const joinButton = document.createElement("button");

            joinButton.className = "joinRoomButton";
            joinButton.textContent = "Войти";
            joinButton.disabled = room.clients >= room.maxClients;

            joinButton.addEventListener("click", () => {

                const playerName = playerNameInput.value.trim();

                if (!playerName || isJoiningRoom || gameRoom) return;

                joinBattle(playerName, {
                    mode: "join",
                    roomId: room.roomId
                });
            });

            row.append(name, players, joinButton);
            roomList.appendChild(row);
        }

        lobbyStatus.textContent = rooms.length > 0
            ? `Доступных комнат: ${rooms.length}`
            : "Нет доступных комнат";

    } catch (error) {

        console.error("Room list error:", error);

        lobbyStatus.textContent = "Сервер недоступен";

    } finally {

        isRefreshingRooms = false;
    }
}

// Автоматически обновляем список комнат
window.setInterval(() => {
    void refreshRoomList();
}, 3000);

// Подключаемся после ввода имени
loginForm.addEventListener("submit", (event) => {

    event.preventDefault();

    const playerName = playerNameInput.value.trim();

    if (!playerName || loginButton.disabled) return;

    // Открываем лобби
    lobbyPlayerName.textContent = `Игрок: ${playerName}`;

    mainMenu.hidden = true;
    roomLobby.hidden = false;

    lobbyStatus.textContent = "Получение списка комнат...";

    void refreshRoomList();
});

// Подключение к игровому бою
function joinBattle(
    playerName: string,
    options: RoomConnectionOptions
): void {

    if (isJoiningRoom || gameRoom) return;

    isJoiningRoom = true;
    createRoomButton.disabled = true;
    roomNameInput.disabled = true;

    lobbyStatus.textContent = options.mode === "create"
        ? "Создание комнаты..."
        : "Подключение к комнате...";

    connectToRoom(
        playerName,
        options,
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
        },

        (state, sessionId) => {

            const player = state.players.get(sessionId);

            if (!player) return;

            playerTankId = player.tankId;
            playerRole = player.role;
            battleStarted = state.battleStarted;

            // Обновляем лобби до начала боя
            if (!battleStarted) {
                updateCrewLobby(state, sessionId);
                return;
            }

            // Закрываем лобби и активируем управление
            setCrewLobbyVisible(false);

            tryInitializePlayer();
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

        mainMenu.hidden = true;
        roomLobby.hidden = true;
        setCrewLobbyVisible(!battleStarted);

    }).catch(error => {

        console.error("Connection failed:", error);

        lobbyStatus.textContent = options.mode === "create"
            ? "Не удалось создать комнату"
            : "Не удалось войти в комнату";

    }).finally(() => {

        isJoiningRoom = false;
        createRoomButton.disabled = false;
        roomNameInput.disabled = false;
    });
};