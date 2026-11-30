import { Scene, ArcRotateCamera, Vector3, Ray } from "@babylonjs/core";
import { Tank } from "../entities/tank";

interface GunnerInput {
    targetRotation: number;
    targetElevation: number;
}

export function setupGunnerController(
    scene: Scene,
    tank: Tank,
    isEnabled: () => boolean,
    sendInput: (input: GunnerInput) => void,
    sendShoot: () => void
): void {

    const minElevation = -10 * Math.PI / 180;
    const maxElevation = 20 * Math.PI / 180;
    const sensitivity = 0.003;
    const sniperSensitivity = 0.001;

    let sniperTargetRotation = 0;
    let sniperTargetElevation = 0;
    let elapsedTime = 0;

    // Отправляем команду выстрела
    window.addEventListener("mousedown", event => {
        if (!isEnabled() || !document.pointerLockElement) return;
        if (event.button !== 0) return;

        sendShoot();
    });

    // Обработка движения мыши
    window.addEventListener("mousemove", event => {

        if (!isEnabled() || !document.pointerLockElement) {
            return;
        }

        const camera = scene.activeCamera;

        // Управление в снайперском режиме
        if (camera?.name === "sniperCamera") {

            const currentRotation =
                tank.root.rotation.y +
                tank.turretPivot.rotation.y;

            const maxOffset = 30 * Math.PI / 180;

            sniperTargetRotation = Math.max(
                currentRotation - maxOffset,
                Math.min(
                    currentRotation + maxOffset,
                    sniperTargetRotation +
                    event.movementX * sniperSensitivity
                )
            );

            sniperTargetElevation -=
                event.movementY * sniperSensitivity;

            sniperTargetElevation = Math.max(
                minElevation,
                Math.min(maxElevation, sniperTargetElevation)
            );

            return;
        }

        // Управление свободной камерой
        if (
            !(camera instanceof ArcRotateCamera) ||
            camera.name !== "gunnerCamera"
        ) {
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

    scene.onBeforeRenderObservable.add(() => {

        if (!isEnabled()) return;

        const camera = scene.activeCamera;

        elapsedTime += scene.getEngine().getDeltaTime();

        // Запоминаем направление для снайперского режима
        if (camera?.name !== "sniperCamera") {
            sniperTargetRotation =
                tank.root.rotation.y +
                tank.turretPivot.rotation.y;

            sniperTargetElevation =
                -tank.gunPivot.rotation.x;
        }

        // Отправляем команды с интервалом 50 мс
        if (elapsedTime < 50) return;

        elapsedTime = 0;

        if (camera?.name === "sniperCamera") {

            sendInput({
                targetRotation: sniperTargetRotation,
                targetElevation: sniperTargetElevation
            });

            return;
        }

        if (
            !(camera instanceof ArcRotateCamera) ||
            camera.name !== "gunnerCamera"
        ) {
            return;
        }

        // Определяем направление взгляда камеры
        const viewDirection = new Vector3(
            -Math.cos(camera.alpha) * Math.sin(camera.beta),
            -Math.cos(camera.beta),
            -Math.sin(camera.alpha) * Math.sin(camera.beta)
        );

        const ray = new Ray(
            camera.target.subtract(
                viewDirection.scale(camera.radius)
            ),
            viewDirection,
            1000
        );

        // Определяем точку прицеливания
        const hit = scene.pickWithRay(ray, mesh =>
            mesh.isPickable &&
            mesh.isEnabled() &&
            !mesh.isDescendantOf(tank.root)
        );

        let aimPoint = hit?.pickedPoint ??
            ray.origin.add(viewDirection.scale(1000));

        tank.gunPivot.computeWorldMatrix(true);

        // Проверяем, находится ли точка прицеливания
        // впереди основания башни по направлению взгляда
        const offset = aimPoint.subtract(
            tank.turretPivot.getAbsolutePosition()
        );

        const forward = new Vector3(
            viewDirection.x,
            0,
            viewDirection.z
        ).normalize();

        const horizontalOffset = new Vector3(
            offset.x,
            0,
            offset.z
        );

        if (Vector3.Dot(horizontalOffset, forward) <= 0) {
            aimPoint = camera.target.add(viewDirection.scale(1000));
        }
        const direction = aimPoint
            .subtract(tank.gunPivot.getAbsolutePosition())
            .normalize();

        // Передаём желаемое направление серверу
        sendInput({
            targetRotation: Math.atan2(
                direction.x,
                direction.z
            ),
            targetElevation: Math.max(
                minElevation,
                Math.min(
                    maxElevation,
                    Math.asin(direction.y)
                )
            )
        });
    });
}