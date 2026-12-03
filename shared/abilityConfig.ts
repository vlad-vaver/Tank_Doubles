// Идентификаторы способностей
export type AbilityId = "sonar";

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
    }
};

// Параметры визуальной волны сонара
export const SONAR_WAVE_DURATION = 1;