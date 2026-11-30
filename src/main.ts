import {
    Engine, Scene, Color4, FreeCamera, Vector3, MeshBuilder,
    HemisphericLight, StandardMaterial, Color3, DirectionalLight
} from "@babylonjs/core";
import "./style.css";
import { connectToRoom } from "./network/connection";
import { TankManager } from "./entities/tankManager";
import { setupPlayerController } from "./controllers/playerController";
import { Room } from "colyseus.js";
import { MAP_SIZE, OBSTACLES } from "../shared/mapConfig";

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const engine = new Engine(canvas, true);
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
}

const tankManager = new TankManager(scene);
let playerRole = "";
let playerTankId = "";
let gameRoom: Room | null = null;
let playerInitialized = false;

scene.onBeforeRenderObservable.add(() => {
    tankManager.update(engine.getDeltaTime() / 1000);
});

// Ждём роль, идентификатор, модель и подключение
function tryInitializePlayer(): void {
    if (playerInitialized || !gameRoom || !playerTankId) return;
    if (playerRole !== "driver" && playerRole !== "gunner") return;

    const tank = tankManager.getTank(playerTankId);
    if (!tank) return;

    playerInitialized = true;
    setupPlayerController(scene, canvas, tank, playerRole,
        () => gameRoom !== null,
        (type, input) => gameRoom?.send(type, input)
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
        tankManager.updateState(tankId, state);
        tryInitializePlayer();
    },
    (tankId) => {
        playerTankId = tankId;
        tryInitializePlayer();
    }
).then(room => {
    gameRoom = room;
    room.onLeave(() => {
        gameRoom = null;
        playerRole = "";
        playerTankId = "";
        document.exitPointerLock();
    });
    tryInitializePlayer();
}).catch(error => console.error("Connection failed:", error));
