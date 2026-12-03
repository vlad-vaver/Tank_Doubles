import { TankState } from "../schemas/TankState";
import {
    OBSTACLES,
    getObstacleDimensions
} from "../../shared/mapConfig";
import {
    SPOTTING_RANGE,
    SPOTTING_ANGLE,
    SPOTTING_HEIGHT
} from "../../shared/spottingConfig";
import { SmokeState } from "../schemas/SmokeState";
import { MapSchema } from "@colyseus/schema";

// Проверяем возможность обнаружения противника
export function canSpot(
    observer: TankState,
    target: TankState,
    smokeZones: MapSchema<SmokeState>
): boolean {
    if (observer.hp <= 0 || target.hp <= 0) return false;

    const dx = target.x - observer.x;
    const dz = target.z - observer.z;
    const distance = Math.hypot(dx, dz);

    // Проверяем дальность обнаружения
    if (distance > SPOTTING_RANGE) return false;

    // Проверяем угол относительно корпуса
    const targetAngle = Math.atan2(dx, dz);
    const difference = targetAngle - observer.hullRotation;

    const angle = Math.atan2(
        Math.sin(difference),
        Math.cos(difference)
    );

    if (Math.abs(angle) > SPOTTING_ANGLE / 2) return false;

    // Проверяем пересечение линии обзора с дымовыми зонами
    const segmentLengthSquared = dx * dx + dz * dz;

    for (const zone of smokeZones.values()) {

        if (zone.remainingTime <= 0) continue;

        // Находим ближайшую к центру дыма точку линии обзора
        const t = segmentLengthSquared > 0
            ? Math.max(0, Math.min(1,
                (
                    (zone.x - observer.x) * dx +
                    (zone.z - observer.z) * dz
                ) / segmentLengthSquared
            ))
            : 0;

        const closestX = observer.x + dx * t;
        const closestZ = observer.z + dz * t;

        const distanceToSmoke = Math.hypot(
            closestX - zone.x,
            closestZ - zone.z
        );

        // Дым блокирует обнаружение
        if (distanceToSmoke <= zone.radius) return false;
    }

    // Проверяем наличие зданий между танками
    for (const obstacle of OBSTACLES) {
        // Низкие препятствия не блокируют обзор
        // Проверяем высоту препятствия относительно линии обзора
        const elevation = obstacle.y ?? 0;

        if (
            elevation > SPOTTING_HEIGHT ||
            elevation + obstacle.height < SPOTTING_HEIGHT
        ) continue;
        const { width, depth } =
            getObstacleDimensions(obstacle);

        const minX = obstacle.x - width / 2;
        const maxX = obstacle.x + width / 2;
        const minZ = obstacle.z - depth / 2;
        const maxZ = obstacle.z + depth / 2;

        let tMin = 0;
        let tMax = 1;

        for (const [origin, direction, min, max] of [
            [observer.x, dx, minX, maxX],
            [observer.z, dz, minZ, maxZ]
        ]) {
            if (Math.abs(direction) < 0.000001) {
                if (origin < min || origin > max) {
                    tMin = Infinity;
                    break;
                }

                continue;
            }

            const t1 = (min - origin) / direction;
            const t2 = (max - origin) / direction;

            tMin = Math.max(tMin, Math.min(t1, t2));
            tMax = Math.min(tMax, Math.max(t1, t2));

            if (tMin > tMax) break;
        }

        if (tMin <= tMax) return false;
    }

    return true;
}