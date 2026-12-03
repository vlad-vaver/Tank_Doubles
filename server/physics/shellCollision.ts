import { TankState } from "../schemas/TankState";
import {
    OBSTACLES,
    getObstacleDimensions
} from "../../shared/mapConfig";

interface Point { x: number; y: number; z: number; }

type Hit = { kind: "ground" | "obstacle"; t: number } |
{ kind: "tank"; tankId: string; t: number };

// Пересечение отрезка с прямоугольным объёмом
function intersectBox(start: Point, end: Point, min: Point, max: Point): number | null {
    let enter = 0;
    let exit = 1;
    for (const axis of ["x", "y", "z"] as const) {
        const delta = end[axis] - start[axis];
        if (Math.abs(delta) < 1e-9) {
            if (start[axis] < min[axis] || start[axis] > max[axis]) return null;
            continue;
        }
        const a = (min[axis] - start[axis]) / delta;
        const b = (max[axis] - start[axis]) / delta;
        enter = Math.max(enter, Math.min(a, b));
        exit = Math.min(exit, Math.max(a, b));
        if (enter > exit) return null;
    }
    return enter;
}

// Переводим координаты в локальную систему корпуса
function toLocal(point: Point, tank: TankState): Point {
    const dx = point.x - tank.x;
    const dz = point.z - tank.z;
    const c = Math.cos(tank.hullRotation);
    const s = Math.sin(tank.hullRotation);
    return { x: dx * c - dz * s, y: point.y, z: dx * s + dz * c };
}

// Ищем ближайшее попадание на отрезке полёта
export function findShellHit(
    start: Point, end: Point, ownerTankId: string,
    tanks: { forEach(callback: (tank: TankState, tankId: string) => void): void }
): Hit | null {
    let nearest: Hit | null = null;
    const consider = (hit: Hit): void => {
        if (!nearest || hit.t < nearest.t) nearest = hit;
    };

    if (start.y <= 0) consider({ kind: "ground", t: 0 });
    else if (end.y <= 0) consider({ kind: "ground", t: start.y / (start.y - end.y) });

    for (const obstacle of OBSTACLES) {

        const { width, depth } =
            getObstacleDimensions(obstacle);

        const elevation = obstacle.y ?? 0;

        const t = intersectBox(
            start,
            end,
            {
                x: obstacle.x - width / 2,
                y: elevation,
                z: obstacle.z - depth / 2
            },
            {
                x: obstacle.x + width / 2,
                y: elevation + obstacle.height,
                z: obstacle.z + depth / 2
            }
        );

        if (t !== null) {
            consider({ kind: "obstacle", t });
        }
    }

    tanks.forEach((tank, tankId) => {
        if (tankId === ownerTankId) return;
        const t = intersectBox(toLocal(start, tank), toLocal(end, tank),
            { x: -1.85, y: 0, z: -3 }, { x: 1.85, y: 2.4, z: 3 });
        if (t !== null) consider({ kind: "tank", tankId, t });
    });
    return nearest;
}
