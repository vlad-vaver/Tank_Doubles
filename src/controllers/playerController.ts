import { Scene, Vector3, Ray, Matrix } from "@babylonjs/core";
import { Tank } from "../entities/tank";
import { RELOAD_SEQUENCE_LENGTH, RELOAD_KEY_COUNT } from "../../shared/combatConfig";
import type { NetworkTankState } from "../network/connection";
import { setupDriverController } from "./driverController";
import { setupGunnerController } from "./gunnerController";
import { createDriverCamera } from "../cameras/driverCamera";
import { createGunnerCamera } from "../cameras/gunnerCamera";
import { createSniperCamera } from "../cameras/sniperCamera";
import { setupAbilityController } from "./abilityController";
import { setupAbilityUI } from "../ui/abilityUI";

// Подключаем управление и интерфейс к своему танку
export function setupPlayerController(
    scene: Scene,
    canvas: HTMLCanvasElement,
    tank: Tank,
    role: "driver" | "gunner",
    isConnected: () => boolean,
    send: (type: string, input: object) => void,
    getReloadState: () => NetworkTankState | undefined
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

    // Подключаем управление способностями наводчика
    if (role === "gunner") {

        setupAbilityController(
            isConnected,
            send,
            getReloadState
        );

        setupAbilityUI(
            scene,
            isConnected,
            getReloadState
        );
    }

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

    // Отправляем отдельные нажатия цифровых клавиш водителя
    window.addEventListener("keydown", event => {
        if (role !== "driver" || !isConnected() || event.repeat ||
            event.ctrlKey || event.altKey || event.metaKey) return;
        const state = getReloadState();
        if (!state || state.hp <= 0 || state.reloadRemaining <= 0) return;
        if (!/^(Digit|Numpad)[1-9]$/.test(event.code)) return;
        const key = Number(event.code.slice(-1));
        if (key > RELOAD_KEY_COUNT) return;
        event.preventDefault();
        send("reloadInput", { key, attemptId: state.reloadAttemptId });
    });

    // Показываем прогресс обоим членам экипажа
    const reload = document.getElementById("gunnerReload")!;
    const reloadText = document.getElementById("gunnerReloadText")!;
    const reloadFill = document.getElementById("gunnerReloadFill")!;
    const driverReload = document.getElementById("driverReload")!;
    const keys = document.getElementById("driverReloadKeys")!;
    const driverProgress = document.getElementById("driverReloadProgress")!;
    let lastAttempt = -1;
    let lastErrors = 0;
    let errorUntil = 0;

    scene.onBeforeRenderObservable.add(() => {
        const state = getReloadState();
        const active = isConnected() && !!state && state.hp > 0;
        reload.hidden = !active || role !== "gunner";
        driverReload.hidden = !active || role !== "driver" ||
            !state || state.reloadRemaining <= 0;
        if (!active || !state) return;

        const ready = state.reloadRemaining <= 0;
        const progress = ready ? RELOAD_SEQUENCE_LENGTH : state.reloadProgress;
        if (!reload.hidden) {
            reload.classList.toggle("ready", ready);
            reloadText.textContent = ready ? "ГОТОВ" :
                `ПЕРЕЗАРЯДКА ${progress}/${RELOAD_SEQUENCE_LENGTH}`;
            reloadFill.style.width = `${100 * progress / RELOAD_SEQUENCE_LENGTH}%`;
        }
        if (driverReload.hidden) return;

        if (lastAttempt !== state.reloadAttemptId) {
            lastAttempt = state.reloadAttemptId;
            lastErrors = 0;
            errorUntil = 0;
            keys.replaceChildren(...Array.from(state.reloadSequence, digit => {
                const cell = document.createElement("span");
                cell.textContent = digit;
                return cell;
            }));
        }
        if (state.reloadErrors > lastErrors) errorUntil = performance.now() + 250;
        lastErrors = state.reloadErrors;
        driverReload.classList.toggle("error", performance.now() < errorUntil);
        Array.from(keys.children).forEach((cell, index) => {
            cell.classList.toggle("done", index < progress);
            cell.classList.toggle("next", index === progress);
        });
        driverProgress.textContent = `${progress}/${RELOAD_SEQUENCE_LENGTH}`;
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
