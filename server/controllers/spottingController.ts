import { TankState } from "../schemas/TankState";
import { OBSTACLES } from "../../shared/mapConfig";
import {
    SPOTTING_RANGE,
    SPOTTING_ANGLE
} from "../../shared/spottingConfig";

// Проверяем возможность обнаружения противника
export function canSpot(
    observer: TankState,
    target: TankState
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

    // Проверяем наличие зданий между танками
    for (const obstacle of OBSTACLES) {
        const minX = obstacle.x - obstacle.width / 2;
        const maxX = obstacle.x + obstacle.width / 2;
        const minZ = obstacle.z - obstacle.depth / 2;
        const maxZ = obstacle.z + obstacle.depth / 2;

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