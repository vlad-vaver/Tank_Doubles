// Идентификаторы способностей
export type AbilityId = "sonar" | "smoke";

// Параметры способности
export interface AbilityConfig {
    name: string;
    key: string;
    sequence: string;
    cooldown: number;
    duration: number;
}

// Конфигурация способностей
export const ABILITIES: Record<AbilityId, AbilityConfig> = {
    sonar: {
        name: "Сонар",
        key: "KeyQ",
        sequence: "241356",
        cooldown: 30,
        duration: 5
    },
    smoke: {
        name: "Дымовая завеса",
        key: "KeyE",
        sequence: "352614",
        cooldown: 30,
        duration: 10
    }
};

// Параметры визуальной волны сонара
export const SONAR_WAVE_DURATION = 1;

// Радиус дымовой завесы в метрах
export const SMOKE_RADIUS = 15;