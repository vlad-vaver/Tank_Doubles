// Размеры игровой карты в метрах
export const MAP_SIZE = 200;

// Типы объектов окружения
export type ObstacleType =
    | "warehouse"
    | "factory"
    | "garage"
    | "container"
    | "ruinedBuilding"
    | "barrier";

// Параметры препятствия
export interface ObstacleConfig {
    id: string;
    type?: ObstacleType;
    color?: "red" | "blue" | "green";
    x: number;
    z: number;
    width: number;
    depth: number;
    height: number;
}

// Препятствия игровой карты
export const OBSTACLES: ObstacleConfig[] = [
    // Северный квартал
    { id: "building_01", type: "warehouse", x: -40, z: 40, width: 30, depth: 30, height: 8 },
    { id: "building_02", type: "factory", x: 0, z: 40, width: 20, depth: 30, height: 10 },
    // Разрушенное здание
    { id: "ruin_01", type: "ruinedBuilding", x: 40, z: 54, width: 30, depth: 2, height: 8 },
    { id: "ruin_02", type: "ruinedBuilding", x: 26, z: 39, width: 2, depth: 28, height: 6 },
    { id: "ruin_03", type: "ruinedBuilding", x: 54, z: 47.5, width: 2, depth: 11, height: 7 },
    { id: "ruin_04", type: "ruinedBuilding", x: 54, z: 28.5, width: 2, depth: 7, height: 4 },
    { id: "ruin_05", type: "ruinedBuilding", x: 31.5, z: 26, width: 9, depth: 2, height: 5 },
    { id: "ruin_06", type: "ruinedBuilding", x: 48.5, z: 26, width: 9, depth: 2, height: 3 },

    // Южный квартал
    { id: "building_04", x: -40, z: -40, width: 30, depth: 30, height: 8 },
    { id: "building_05", x: 0, z: -40, width: 20, depth: 30, height: 10 },
    { id: "building_06", x: 40, z: -40, width: 30, depth: 30, height: 8 },

    // Западный квартал
    { id: "building_07", type: "garage", x: -80, z: 40, width: 20, depth: 30, height: 6 },
    { id: "building_08", x: -80, z: 0, width: 20, depth: 20, height: 8 },
    { id: "building_09", x: -80, z: -40, width: 20, depth: 30, height: 6 },

    // Восточный квартал
    { id: "building_10", x: 80, z: 40, width: 20, depth: 30, height: 6 },
    { id: "building_11", x: 80, z: 0, width: 20, depth: 20, height: 8 },
    { id: "building_12", x: 80, z: -40, width: 20, depth: 30, height: 6 },

    {
        id: "container_01",
        type: "container",
        color: "red",
        x: -20,
        z: 0,
        width: 12,
        depth: 2.5,
        height: 2.6
    },

    {
        id: "barrier_01",
        type: "barrier",
        x: -10,
        z: 0,
        width: 4,
        depth: 0.8,
        height: 1.2
    },
];

// Стартовые позиции танков
export const TANK_SPAWNS = [
    { id: "tank_1", x: -65, z: -65, rotation: 0 },
    { id: "tank_2", x: 65, z: 65, rotation: Math.PI },
];