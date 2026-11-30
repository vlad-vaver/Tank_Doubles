import { Scene } from "@babylonjs/core";

// Команды водителя
interface DriverInput {
    forward: boolean;
    backward: boolean;
    left: boolean;
    right: boolean;
}

export function setupDriverController(
    scene: Scene,
    isEnabled: () => boolean,
    sendInput: (input: DriverInput) => void
): void {

    const keys = new Set<string>();

    window.addEventListener("keydown", event => {
        if (isEnabled()) {
            keys.add(event.code);
        }
    });

    window.addEventListener("keyup", event => {
        keys.delete(event.code);
    });

    window.addEventListener("blur", () => {
        keys.clear();
    });

    let elapsedTime = 0;

    scene.onBeforeRenderObservable.add(() => {

        if (!isEnabled()) {
            keys.clear();
            return;
        }

        elapsedTime += scene.getEngine().getDeltaTime();

        // Отправляем команды 20 раз в секунду
        if (elapsedTime < 50) return;

        elapsedTime = 0;

        sendInput({
            forward: keys.has("KeyW"),
            backward: keys.has("KeyS"),
            left: keys.has("KeyA"),
            right: keys.has("KeyD")
        });
    });
}