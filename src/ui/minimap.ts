import {
    MAP_SIZE,
    OBSTACLES,
    getObstacleDimensions
} from "../../shared/mapConfig";
import { TankState, SpottedTank } from "../network/connection";

export function drawMinimap(
    canvas: HTMLCanvasElement,
    tank: TankState,
    enemies: SpottedTank[]
): void {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    const scale = size / MAP_SIZE;

    // Преобразуем мировые координаты в координаты карты
    const mapX = (x: number) => size / 2 + x * scale;
    const mapY = (z: number) => size / 2 - z * scale;

    // Фон карты
    ctx.fillStyle = "#202520";
    ctx.fillRect(0, 0, size, size);

    // Здания
    ctx.fillStyle = "#777777";

    for (const obstacle of OBSTACLES) {

        const { width, depth } =
            getObstacleDimensions(obstacle);

        ctx.fillRect(
            mapX(obstacle.x - width / 2),
            mapY(obstacle.z + depth / 2),
            width * scale,
            depth * scale
        );
    }

    // Обнаруженные противники
    ctx.fillStyle = "#ff4444";

    for (const enemy of enemies) {
        ctx.beginPath();
        ctx.arc(mapX(enemy.x), mapY(enemy.z), 4, 0, Math.PI * 2);
        ctx.fill();
    }

    // Корпус собственного танка
    ctx.save();
    ctx.translate(mapX(tank.x), mapY(tank.z));
    ctx.rotate(tank.hullRotation);

    ctx.fillStyle = "#80ff80";
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();

    // Направление башни
    ctx.rotate(tank.turretRotation);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -12);
    ctx.stroke();

    ctx.restore();
}