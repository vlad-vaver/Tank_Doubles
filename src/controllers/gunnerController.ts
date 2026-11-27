import {
    Scene,
    ArcRotateCamera,
    Vector3,
    Ray,
    Matrix
} from "@babylonjs/core";
import { Tank } from "../entities/tank";

// Подключаем управление наводчиком
export function setupGunnerController(
    scene: Scene,
    tank: Tank
): void {

    // Параметры наведения
    const rotationSpeed = 45 * Math.PI / 180;
    const elevationSpeed = 20 * Math.PI / 180;
    const minElevation = -10 * Math.PI / 180;
    const maxElevation = 20 * Math.PI / 180;
    const sensitivity = 0.003;

    // Параметры снайперского наведения
    const sniperSensitivity = 0.001;

    let sniperTargetRotation = 0;
    let sniperTargetElevation = 0;

    // Управляем независимой камерой
    window.addEventListener("mousemove", (event) => {
        const camera = scene.activeCamera;
        // Наведение в снайперском режиме
        if (camera?.name === "sniperCamera") {
            if (!document.pointerLockElement) {
                return;
            }

            // Определяем фактический угол башни
            const currentRotation =
                tank.root.rotation.y + tank.turretPivot.rotation.y;

            // Ограничиваем отставание башни от мыши
            const maxRotationOffset = 30 * Math.PI / 180;

            sniperTargetRotation = Math.max(
                currentRotation - maxRotationOffset,
                Math.min(
                    currentRotation + maxRotationOffset,
                    sniperTargetRotation +
                    event.movementX * sniperSensitivity
                )
            );
            sniperTargetElevation -= event.movementY * sniperSensitivity;

            sniperTargetElevation = Math.max(
                minElevation,
                Math.min(maxElevation, sniperTargetElevation)
            );

            return;
        }

        if (!(camera instanceof ArcRotateCamera) ||
            camera.name !== "gunnerCamera" ||
            !document.pointerLockElement) {
            return;
        }

        camera.alpha -= event.movementX * sensitivity;

        camera.beta = Math.max(
            0.3,
            Math.min(
                Math.PI / 2 + 0.15,
                camera.beta - event.movementY * sensitivity
            )
        );
    });

    // Плавно изменяем значение
    function moveTowards(
        current: number,
        target: number,
        maxChange: number
    ): number {
        const difference = target - current;

        return current + Math.sign(difference) *
            Math.min(Math.abs(difference), maxChange);
    }

    // Обновляем наведение каждый кадр
    scene.onBeforeRenderObservable.add(() => {
        const camera = scene.activeCamera;
        // Обновляем наведение в снайперском режиме
        if (camera?.name === "sniperCamera") {
            const dt = scene.getEngine().getDeltaTime() / 1000;

            const difference =
                sniperTargetRotation -
                tank.root.rotation.y -
                tank.turretPivot.rotation.y;

            const shortestAngle = Math.atan2(
                Math.sin(difference),
                Math.cos(difference)
            );

            tank.turretPivot.rotation.y += moveTowards(
                0,
                shortestAngle,
                rotationSpeed * dt
            );

            tank.gunPivot.rotation.x = moveTowards(
                tank.gunPivot.rotation.x,
                -sniperTargetElevation,
                elevationSpeed * dt
            );

            return;
        }

        // Сохраняем текущее направление для перехода в снайперский режим
        sniperTargetRotation =
            tank.root.rotation.y + tank.turretPivot.rotation.y;

        sniperTargetElevation = -tank.gunPivot.rotation.x;

        if (!(camera instanceof ArcRotateCamera) ||
            camera.name !== "gunnerCamera") {
            return;
        }

        const deltaTime = scene.getEngine().getDeltaTime() / 1000;

        // Определяем направление взгляда камеры
        const viewDirection = new Vector3(
            -Math.cos(camera.alpha) * Math.sin(camera.beta),
            -Math.cos(camera.beta),
            -Math.sin(camera.alpha) * Math.sin(camera.beta)
        );

        // Выпускаем луч из позиции камеры
        const ray = new Ray(
            camera.target.subtract(viewDirection.scale(camera.radius)),
            viewDirection,
            1000
        );

        // Ищем точку попадания, исключая собственный танк
        const hit = scene.pickWithRay(ray, (mesh) => {
            return mesh.isPickable &&
                mesh.isEnabled() &&
                !mesh.isDescendantOf(tank.root);
        });

        // Определяем точку прицеливания
        const aimPoint = hit?.pickedPoint ??
            ray.origin.add(viewDirection.scale(1000));

        // Вычисляем направление от орудия до цели
        tank.gunPivot.computeWorldMatrix(true);

        const direction = aimPoint
            .subtract(tank.gunPivot.getAbsolutePosition())
            .normalize();

        // Вычисляем целевой угол башни относительно корпуса
        const targetRotation =
            Math.atan2(direction.x, direction.z) -
            tank.root.rotation.y;

        // Выбираем кратчайшее направление поворота
        const difference =
            targetRotation - tank.turretPivot.rotation.y;

        const shortestAngle = Math.atan2(
            Math.sin(difference),
            Math.cos(difference)
        );

        tank.turretPivot.rotation.y += moveTowards(
            0,
            shortestAngle,
            rotationSpeed * deltaTime
        );

        // Вычисляем целевой наклон орудия
        const targetElevation = Math.max(
            minElevation,
            Math.min(
                maxElevation,
                Math.asin(direction.y)
            )
        );

        tank.gunPivot.rotation.x = moveTowards(
            tank.gunPivot.rotation.x,
            -targetElevation,
            elevationSpeed * deltaTime
        );
    });
}