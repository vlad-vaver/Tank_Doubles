import { Scene, Sound, Vector3 } from "@babylonjs/core";

export class AudioManager {

    private sounds = new Map<string, Sound>();
    private enemyEngines = new Map<string, Sound>();
    private enemyTurrets = new Map<string, Sound>();

    constructor(private scene: Scene) {

        // Загружаем звуковые ресурсы
        this.load("engine", "engine.wav", true);
        this.load("turret", "turret.mp3", true);
        this.load("reload", "reload.mp3");
        this.load("destruction", "destruction.mp3");
    }

    // Загрузка звука
    private load(
        name: string,
        file: string,
        loop = false
    ): void {

        const sound = new Sound(
            name,
            `/sounds/${file}`,
            this.scene,
            null,
            {
                loop,
                autoplay: false,
                spatialSound: name !== "reload"
                    && name !== "engine"
                    && name !== "turret",
                distanceModel: "linear",
                maxDistance: 150,
                refDistance: 5,
                volume: 0.5
            }
        );

        this.sounds.set(name, sound);
    }

    // Воспроизведение звука
    play(name: string, position?: Vector3): void {

        const sound = this.sounds.get(name);

        if (!sound || !sound.isReady()) return;

        if (position) {
            sound.setPosition(position);
        }

        if (!sound.isPlaying) {
            sound.play();
        }
    }

    // Воспроизводим независимый пространственный звук
    playSpatial(
        name: string,
        position: Vector3,
        volume = 0.5
    ): void {
        const buffer = this.sounds.get(name)?.getAudioBuffer();
        if (!buffer) return;

        const sound = new Sound(name, buffer, this.scene, null, {
            autoplay: false,
            loop: false,
            spatialSound: true,
            distanceModel: "linear",
            maxDistance: 150,
            refDistance: 5,
            volume
        });

        sound.setPosition(position);
        sound.onEndedObservable.addOnce(() => sound.dispose());
        sound.play();
    }

    // Остановка звука
    stop(name: string): void {
        this.sounds.get(name)?.stop();
    }

    // Изменение громкости
    setVolume(name: string, volume: number): void {
        this.sounds.get(name)?.setVolume(volume);
    }

    // Изменение тональности
    setPlaybackRate(name: string, rate: number): void {
        this.sounds.get(name)?.setPlaybackRate(rate);
    }

    // Обновление позиции источника
    setPosition(name: string, position: Vector3): void {
        this.sounds.get(name)?.setPosition(position);
    }

    // Обновляем звук двигателя противника
    updateEnemyEngine(
        tankId: string,
        position: Vector3,
        speedRatio: number
    ): void {

        let sound = this.enemyEngines.get(tankId);

        if (!sound) {
            sound = new Sound(
                `engine_${tankId}`,
                "/sounds/engine.wav",
                this.scene,
                null,
                {
                    loop: true,
                    autoplay: false,
                    spatialSound: true,
                    distanceModel: "linear",
                    maxDistance: 60,
                    refDistance: 5,
                    volume: 0.1
                }
            );

            this.enemyEngines.set(tankId, sound);
        }

        if (!sound.isReady()) return;

        sound.setPosition(position);
        sound.setVolume(0.15 + speedRatio * 0.15);
        sound.setPlaybackRate(0.3 + speedRatio * 0.7);

        if (!sound.isPlaying) {
            sound.play();
        }
    }

    // Останавливаем двигатель противника
    stopEnemyEngine(tankId: string): void {
        const sound = this.enemyEngines.get(tankId);

        if (sound?.isPlaying) {
            sound.stop();
        }
    }
    // Обновляем звук вращения башни
    updateTurret(
        tankId: string,
        position: Vector3,
        isOwnTank: boolean,
        isRotating: boolean,
        deltaTime: number
    ): void {

        let sound = isOwnTank
            ? this.sounds.get("turret")
            : this.enemyTurrets.get(tankId);

        if (!sound && !isOwnTank && isRotating) {

            sound = new Sound(
                `turret_${tankId}`,
                "/sounds/turret.mp3",
                this.scene,
                null,
                {
                    loop: true,
                    autoplay: false,
                    spatialSound: true,
                    distanceModel: "linear",
                    maxDistance: 25,
                    refDistance: 3,
                    volume: 0
                }
            );

            this.enemyTurrets.set(tankId, sound);
        }

        if (!sound || !sound.isReady()) return;

        if (!isOwnTank) {
            sound.setPosition(position);
        }

        // Плавно изменяем громкость
        const targetVolume = isRotating ? 0.15 : 0;

        if (isRotating && !sound.isPlaying) {
            sound.setVolume(0);
            sound.play();
        }

        const factor = 1 - Math.exp(-12 * deltaTime);

        const volume = sound.getVolume()
            + (targetVolume - sound.getVolume()) * factor;

        sound.setVolume(volume);

        if (!isRotating && volume < 0.001 && sound.isPlaying) {
            sound.stop();
            sound.setVolume(0);
        }
    }
}