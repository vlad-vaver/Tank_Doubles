import { Scene, Vector3, Ray, Matrix } from "@babylonjs/core";
import { Tank } from "../entities/tank";
import { RELOAD_TIME } from "../../shared/combatConfig";
import { setupDriverController } from "./driverController";
import { setupGunnerController } from "./gunnerController";
import { createDriverCamera } from "../cameras/driverCamera";
import { createGunnerCamera } from "../cameras/gunnerCamera";
import { createSniperCamera } from "../cameras/sniperCamera";

// Подключаем управление и интерфейс к своему танку
export function setupPlayerController(
    scene: Scene,
    canvas: HTMLCanvasElement,
    tank: Tank,
    role: "driver" | "gunner",
    isConnected: () => boolean,
    send: (type: string, input: object) => void,
    getReloadRemaining: () => number | undefined
): void {
    const driverCamera = createDriverCamera(scene, tank);
    const gunnerCamera = createGunnerCamera(scene, tank);
    const sniperCamera = createSniperCamera(scene, tank);

    // Начальное направление камеры совпадает с направлением башни
    gunnerCamera.alpha = -Math.PI / 2 -
        tank.root.rotation.y - tank.turretPivot.rotation.y;

    scene.activeCamera = role === "driver" ? driverCamera : gunnerCamera;
    const driverView = document.getElementById("driverView")!;

    setupDriverController(scene,
        () => isConnected() && role === "driver",
        input => send("driverInput", input)
    );

    setupGunnerController(scene, tank,
        () => isConnected() && role === "gunner",
        input => send("gunnerInput", input),
        () => send("shoot", {})
    );

    // Захватываем курсор в режиме наводчика
    canvas.addEventListener("click", () => {
        if (!isConnected()) return;
        if (
            scene.activeCamera === gunnerCamera ||
            scene.activeCamera === sniperCamera
        ) {
            canvas.requestPointerLock();
        }
    });

    // Показываем прицел только наводчику
    const gunnerCrosshair = document.getElementById("gunnerCrosshair")!;

    scene.onBeforeRenderObservable.add(() => {
        gunnerCrosshair.style.display =
            isConnected() && (scene.activeCamera === gunnerCamera ||
                scene.activeCamera === sniperCamera) ? "block" : "none";
        driverView.style.display = isConnected() && role === "driver" ? "flex" : "none";
    });

    // Показываем серверное состояние перезарядки
    const reload = document.getElementById("gunnerReload")!;
    const reloadText = document.getElementById("gunnerReloadText")!;
    const reloadFill = document.getElementById("gunnerReloadFill")!;

    scene.onBeforeRenderObservable.add(() => {
        const remaining = getReloadRemaining();
        reload.hidden = !isConnected() || role !== "gunner" ||
            remaining === undefined || !Number.isFinite(remaining);
        if (reload.hidden || remaining === undefined) return;

        const ready = remaining <= 0;
        const progress = Math.max(0, Math.min(1, 1 - remaining / RELOAD_TIME));
        reload.classList.toggle("ready", ready);
        reloadText.textContent = ready ? "ГОТОВ" : `${(Math.ceil(remaining * 10) / 10).toFixed(1)} с`;
        reloadFill.style.width = `${progress * 100}%`;
    });

    // Индикатор фактического направления орудия
    const aimIndicator = document.getElementById("gunnerAimIndicator")!;

    scene.onAfterRenderObservable.add(() => {
        if (!isConnected() || scene.activeCamera !== gunnerCamera) {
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
        if (!isConnected() || event.button !== 2) {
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
        const isSniperMode = isConnected() && scene.activeCamera === sniperCamera;

        for (const mesh of tank.root.getChildMeshes()) {
            mesh.isVisible = !isSniperMode;
        }
    });
}
