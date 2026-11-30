// Размеры игровой карты в метрах
export const MAP_SIZE = 200;

// Параметры препятствия
export interface ObstacleConfig {
    id: string;
    x: number;
    z: number;
    width: number;
    depth: number;
    height: number;
}

// Препятствия игровой карты
export const OBSTACLES: ObstacleConfig[] = [
    // Северный квартал
    { id: "building_01", x: -40, z: 40, width: 30, depth: 30, height: 8 },
    { id: "building_02", x: 0, z: 40, width: 20, depth: 30, height: 10 },
    { id: "building_03", x: 40, z: 40, width: 30, depth: 30, height: 8 },

    // Южный квартал
    { id: "building_04", x: -40, z: -40, width: 30, depth: 30, height: 8 },
    { id: "building_05", x: 0, z: -40, width: 20, depth: 30, height: 10 },
    { id: "building_06", x: 40, z: -40, width: 30, depth: 30, height: 8 },

    // Западный квартал
    { id: "building_07", x: -80, z: 40, width: 20, depth: 30, height: 6 },
    { id: "building_08", x: -80, z: 0, width: 20, depth: 20, height: 8 },
    { id: "building_09", x: -80, z: -40, width: 20, depth: 30, height: 6 },

    // Восточный квартал
    { id: "building_10", x: 80, z: 40, width: 20, depth: 30, height: 6 },
    { id: "building_11", x: 80, z: 0, width: 20, depth: 20, height: 8 },
    { id: "building_12", x: 80, z: -40, width: 20, depth: 30, height: 6 },
];

// Стартовые позиции танков
export const TANK_SPAWNS = [
    { id: "tank_1", x: -65, z: -65, rotation: 0 },
    { id: "tank_2", x: 65, z: 65, rotation: Math.PI },
];