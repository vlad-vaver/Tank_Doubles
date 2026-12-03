import { SmokeState } from "../schemas/SmokeState";
import { MapSchema } from "@colyseus/schema";
import { ABILITIES, SMOKE_RADIUS } from "../../shared/abilityConfig";

// Создаём дымовую зону
export function createSmokeZone(
    x: number,
    z: number
): SmokeState {

    const zone = new SmokeState();

    zone.x = x;
    zone.z = z;
    zone.radius = SMOKE_RADIUS;
    zone.remainingTime = ABILITIES.smoke.duration;

    return zone;
}

// Обновляем время существования дымовых зон
export function updateSmokeZones(
    zones: MapSchema<SmokeState>,
    dt: number
): void {

    zones.forEach((zone, id) => {

        zone.remainingTime = Math.max(
            0,
            zone.remainingTime - dt
        );

        // Удаляем завершившиеся дымовые зоны
        if (zone.remainingTime <= 0) {
            zones.delete(id);
        }
    });
}