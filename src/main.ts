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
    DirectionalLight
} from "@babylonjs/core";
import "./style.css";
import { createTank } from "./entities/tank";
import { setupDriverController } from "./controllers/driverController";
import { setupGunnerController } from "./controllers/gunnerController";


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

// Создаём тестовый танк
const tank = createTank(scene);

// Подключаем управление водителем
setupDriverController(scene, tank);

// Подключаем управление наводчиком
setupGunnerController(scene, tank);

// Смещаем тестовое препятствие
obstacle.position.x = 10;

// Запускаем цикл отрисовки
engine.runRenderLoop(() => {
    scene.render();
});

// Адаптируем размер холста при изменении окна
window.addEventListener("resize", () => {
    engine.resize();
});