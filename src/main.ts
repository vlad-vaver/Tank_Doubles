import {
    Engine,
    Scene,
    Color4,
    FreeCamera,
    Vector3,
    MeshBuilder,
    HemisphericLight,
    StandardMaterial,
    Color3,
    DirectionalLight,
    Ray,
    Matrix
} from "@babylonjs/core";
import "./style.css";
import { createTank } from "./entities/tank";
import { setupDriverController } from "./controllers/driverController";
import { setupGunnerController } from "./controllers/gunnerController";
import { createDriverCamera } from "./cameras/driverCamera";
import { createGunnerCamera } from "./cameras/gunnerCamera";
import { createSniperCamera } from "./cameras/sniperCamera";
import { connectToRoom } from "./network/connection";
import { Room } from "colyseus.js";


// Получаем холст для отображения игры
const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;

// Создаём игровой движок и сцену
const engine = new Engine(canvas, true);
const scene = new Scene(engine);

// Задаём цвет фона сцены
scene.clearColor = new Color4(0.65, 0.75, 0.85, 1);

// Создаём временную камеру для проверки сцены
const camera = new FreeCamera(
    "camera",
    new Vector3(0, 10, -15),
    scene
);

camera.setTarget(Vector3.Zero());

// Подключаем управление временной камерой
camera.attachControl(canvas, true);

// Настраиваем скорость перемещения и чувствительность
camera.speed = 2;
camera.angularSensibility = 2000;

// Назначаем стрелки для временной камеры
camera.keysUp = [38];
camera.keysDown = [40];
camera.keysLeft = [37];
camera.keysRight = [39];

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
    { width: 200, height: 200 },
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

// Создаём тестовое препятствие
const obstacle = MeshBuilder.CreateBox(
    "obstacle",
    { width: 5, height: 4, depth: 5 },
    scene
);

// Размещаем препятствие на поверхности земли
obstacle.position = new Vector3(0, 2, 0);

// Задаём материал препятствия
const obstacleMaterial = new StandardMaterial(
    "obstacleMaterial",
    scene
);

obstacleMaterial.diffuseColor = new Color3(0.6, 0.6, 0.6);
obstacle.material = obstacleMaterial;

// Роль локального игрока
let playerRole = "";
let gameRoom: Room | null = null;

// Создаём тестовый танк
const tank = createTank(scene);
// Целевое состояние танка, полученное от сервера
const targetTankState = {
    x: 0,
    z: 0,
    hullRotation: 0,
    turretRotation: 0,
    gunElevation: 0
};

// Сглаживание углов с учётом кратчайшего направления
function lerpAngle(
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

// Плавное обновление модели танка
scene.onBeforeRenderObservable.add(() => {

    const dt = engine.getDeltaTime() / 1000;
    const factor = 1 - Math.exp(-20 * dt);

    tank.root.position.x +=
        (targetTankState.x - tank.root.position.x) * factor;

    tank.root.position.z +=
        (targetTankState.z - tank.root.position.z) * factor;

    tank.root.rotation.y = lerpAngle(
        tank.root.rotation.y,
        targetTankState.hullRotation,
        factor
    );

    tank.turretPivot.rotation.y = lerpAngle(
        tank.turretPivot.rotation.y,
        targetTankState.turretRotation,
        factor
    );

    tank.gunPivot.rotation.x = lerpAngle(
        tank.gunPivot.rotation.x,
        -targetTankState.gunElevation,
        factor
    );
});

// Подключаем управление водителем
setupDriverController(
    scene,
    () => playerRole === "driver",
    (input) => {
        gameRoom?.send("driverInput", input);
    }
);

// Подключаем управление наводчиком
setupGunnerController(
    scene,
    tank,
    () => playerRole === "gunner",
    (input) => {
        gameRoom?.send("gunnerInput", input);
    }
);

// Создаём и активируем камеру водителя
const driverCamera = createDriverCamera(scene, tank);

camera.detachControl();
scene.activeCamera = driverCamera;

// Активируем камеру наводчика для проверки
const gunnerCamera = createGunnerCamera(scene, tank);
scene.activeCamera = gunnerCamera;

// Создаём камеру снайперского режима
const sniperCamera = createSniperCamera(scene, tank);

// Скрываем смотровую щель водителя
document.getElementById("driverView")!.style.display = "none";

// Переключаем камеры для локального тестирования
const driverView = document.getElementById("driverView")!;
;

// Смещаем тестовое препятствие
obstacle.position.x = 10;

// Захватываем курсор в режиме наводчика
canvas.addEventListener("click", () => {
    if (
        scene.activeCamera === gunnerCamera ||
        scene.activeCamera === sniperCamera
    ) {
        canvas.requestPointerLock();
    }
});

// Освобождаем курсор при смене камеры
window.addEventListener("keydown", (event) => {
    if (event.code === "Digit1" || event.code === "Digit3") {
        document.exitPointerLock();
    }
});

// Показываем прицел только наводчику
const gunnerCrosshair = document.getElementById("gunnerCrosshair")!;

scene.onBeforeRenderObservable.add(() => {
    gunnerCrosshair.style.display =
        scene.activeCamera === gunnerCamera ||
            scene.activeCamera === sniperCamera ? "block" : "none";
});

// Индикатор фактического направления орудия
const aimIndicator = document.getElementById("gunnerAimIndicator")!;

scene.onAfterRenderObservable.add(() => {
    if (scene.activeCamera !== gunnerCamera) {
        aimIndicator.style.display = "none";
        return;
    }

    // Определяем направление ствола
    tank.gunPivot.computeWorldMatrix(true);

    const origin = tank.gunPivot.getAbsolutePosition();
    const direction = tank.gunPivot.getDirection(Vector3.Forward());

    // Определяем точку возможного попадания
    const ray = new Ray(origin, direction, 1000);

    const hit = scene.pickWithRay(ray, (mesh) => {
        return mesh.isPickable &&
            mesh.isEnabled() &&
            !mesh.isDescendantOf(tank.root);
    });

    const point = hit?.pickedPoint ??
        origin.add(direction.scale(1000));

    // Переводим мировые координаты в экранные
    const screenPosition = Vector3.Project(
        point,
        Matrix.Identity(),
        scene.getTransformMatrix(),
        gunnerCamera.viewport.toGlobal(
            canvas.clientWidth,
            canvas.clientHeight
        )
    );

    // Скрываем индикатор за пределами обзора
    if (
        screenPosition.z < 0 ||
        screenPosition.z > 1 ||
        screenPosition.x < 0 ||
        screenPosition.x > canvas.clientWidth ||
        screenPosition.y < 0 ||
        screenPosition.y > canvas.clientHeight
    ) {
        aimIndicator.style.display = "none";
        return;
    }

    aimIndicator.style.display = "block";
    aimIndicator.style.left = `${screenPosition.x}px`;
    aimIndicator.style.top = `${screenPosition.y}px`;
});

// Отключаем контекстное меню браузера
canvas.addEventListener("contextmenu", (event) => {
    event.preventDefault();
});

// Переключаем снайперский режим по ПКМ
canvas.addEventListener("mousedown", (event) => {
    if (event.button !== 2) {
        return;
    }

    if (scene.activeCamera === gunnerCamera) {
        scene.activeCamera = sniperCamera;
    } else if (scene.activeCamera === sniperCamera) {

        // Сохраняем горизонтальное направление наведения
        const worldRotation =
            tank.root.rotation.y + tank.turretPivot.rotation.y;

        gunnerCamera.alpha = -Math.PI / 2 - worldRotation;

        // Возвращаем камеру наводчика
        scene.activeCamera = gunnerCamera;
    }
});

// Скрываем модель своего танка в снайперском режиме
scene.onBeforeRenderObservable.add(() => {
    const isSniperMode = scene.activeCamera === sniperCamera;

    for (const mesh of tank.root.getChildMeshes()) {
        mesh.isVisible = !isSniperMode;
    }
});

// Запускаем цикл отрисовки
engine.runRenderLoop(() => {
    scene.render();
});

// Адаптируем размер холста при изменении окна
window.addEventListener("resize", () => {
    engine.resize();
});

connectToRoom(
    (role) => {
        playerRole = role;

        if (role === "driver") {
            scene.activeCamera = driverCamera;
            driverView.style.display = "flex";
        }

        if (role === "gunner") {
            scene.activeCamera = gunnerCamera;
            driverView.style.display = "none";
        }
    },
    (state) => {
        // Сохраняем актуальное серверное состояние
        targetTankState.x = state.x;
        targetTankState.z = state.z;
        targetTankState.hullRotation = state.hullRotation;
        targetTankState.turretRotation = state.turretRotation;
        targetTankState.gunElevation = state.gunElevation;
    }
).then(room => {
    gameRoom = room;

    room.onLeave(() => {
        gameRoom = null;
        playerRole = "";
    });
}).catch(error => console.error("Connection failed:", error));