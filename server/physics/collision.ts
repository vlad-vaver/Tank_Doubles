import { TankState } from "../schemas/TankState";
import {
    MAP_SIZE,
    OBSTACLES,
    getObstacleDimensions
} from "../../shared/mapConfig";

// Прямоугольный коллайдер
interface Collider {
    x: number;
    z: number;
    width: number;
    depth: number;
    rotation: number;
}

// Размеры коллайдера танка
const TANK_WIDTH = 3.7;
const TANK_DEPTH = 6;

// Проверяем пересечение двух прямоугольников
function intersects(a: Collider, b: Collider): boolean {

    const axesA = [
        { x: Math.cos(a.rotation), z: -Math.sin(a.rotation) },
        { x: Math.sin(a.rotation), z: Math.cos(a.rotation) }
    ];

    const axesB = [
        { x: Math.cos(b.rotation), z: -Math.sin(b.rotation) },
        { x: Math.sin(b.rotation), z: Math.cos(b.rotation) }
    ];

    const axes = [...axesA, ...axesB];

    const dx = b.x - a.x;
    const dz = b.z - a.z;

    // Проверяем проекции на разделяющие оси
    for (const axis of axes) {

        const distance = Math.abs(
            dx * axis.x + dz * axis.z
        );

        const radiusA =
            a.width / 2 * Math.abs(
                axesA[0].x * axis.x + axesA[0].z * axis.z
            ) +
            a.depth / 2 * Math.abs(
                axesA[1].x * axis.x + axesA[1].z * axis.z
            );

        const radiusB =
            b.width / 2 * Math.abs(
                axesB[0].x * axis.x + axesB[0].z * axis.z
            ) +
            b.depth / 2 * Math.abs(
                axesB[1].x * axis.x + axesB[1].z * axis.z
            );

        if (distance >= radiusA + radiusB) {
            return false;
        }
    }

    return true;
}

// Проверяем столкновения танка с препятствиями
export function collidesWithObstacles(tank: TankState): boolean {

    const tankCollider: Collider = {
        x: tank.x,
        z: tank.z,
        width: TANK_WIDTH,
        depth: TANK_DEPTH,
        rotation: tank.hullRotation
    };

    return OBSTACLES.some(obstacle => {

        // Препятствия выше танка не мешают движению
        if ((obstacle.y ?? 0) >= 2.4) return false;

        const { width, depth } =
            getObstacleDimensions(obstacle);

        return intersects(tankCollider, {
            x: obstacle.x,
            z: obstacle.z,
            width,
            depth,
            rotation: 0
        });
    });
}

// Проверяем столкновение двух танков
export function collidesWithTank(
    tank: TankState,
    otherTank: TankState
): boolean {

    return intersects(
        {
            x: tank.x,
            z: tank.z,
            width: TANK_WIDTH,
            depth: TANK_DEPTH,
            rotation: tank.hullRotation
        },
        {
            x: otherTank.x,
            z: otherTank.z,
            width: TANK_WIDTH,
            depth: TANK_DEPTH,
            rotation: otherTank.hullRotation
        }
    );
}

// Проверяем выход корпуса за границы карты
export function collidesWithMapBoundary(tank: TankState): boolean {

    const halfMap = MAP_SIZE / 2;

    const cos = Math.abs(Math.cos(tank.hullRotation));
    const sin = Math.abs(Math.sin(tank.hullRotation));

    // Габариты корпуса с учётом поворота
    const extentX = TANK_WIDTH / 2 * cos + TANK_DEPTH / 2 * sin;
    const extentZ = TANK_WIDTH / 2 * sin + TANK_DEPTH / 2 * cos;

    return (
        Math.abs(tank.x) + extentX > halfMap ||
        Math.abs(tank.z) + extentZ > halfMap
    );
}