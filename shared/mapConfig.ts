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
    rotation?: 0 | 90 | 180 | 270;
    color?: "red" | "blue" | "green";
    x: number;
    z: number;
    y?: number;
    width: number;
    depth: number;
    height: number;
}

// Препятствия игровой карты
export const OBSTACLES: ObstacleConfig[] = [

    // Северный квартал
    {
        id: "warehouse_01",
        type: "warehouse",
        x: -38, z: 55,
        width: 36, depth: 26, height: 8
    },
    {
        id: "factory_01",
        type: "factory",
        x: 38, z: 55,
        width: 36, depth: 28, height: 10
    },

    // Южный квартал
    {
        id: "warehouse_02",
        type: "warehouse",
        rotation: 180,
        x: 38, z: -55,
        width: 36, depth: 26, height: 8
    },
    {
        id: "factory_02",
        type: "factory",
        rotation: 180,
        x: -38, z: -55,
        width: 36, depth: 28, height: 10
    },

    // Западный квартал
    {
        id: "garage_01",
        type: "garage",
        rotation: 90,
        x: -72, z: 27,
        width: 28, depth: 20, height: 6
    },
    {
        id: "factory_03",
        type: "factory",
        rotation: 90,
        x: -72, z: -27,
        width: 28, depth: 20, height: 8
    },

    // Восточный квартал
    {
        id: "garage_02",
        type: "garage",
        rotation: 270,
        x: 72, z: -27,
        width: 28, depth: 20, height: 6
    },
    {
        id: "factory_04",
        type: "factory",
        rotation: 270,
        x: 72, z: 27,
        width: 28, depth: 20, height: 8
    },

    // Западное разрушенное здание
    { id: "ruin_01", type: "ruinedBuilding", x: -40, z: 12, width: 26, depth: 2, height: 8 },
    { id: "ruin_02", type: "ruinedBuilding", x: -52, z: 0, width: 2, depth: 22, height: 6 },
    { id: "ruin_03", type: "ruinedBuilding", x: -28, z: 8, width: 2, depth: 6, height: 7 },
    { id: "ruin_04", type: "ruinedBuilding", x: -28, z: -8, width: 2, depth: 6, height: 4 },
    { id: "ruin_05", type: "ruinedBuilding", x: -49, z: -12, width: 8, depth: 2, height: 5 },
    { id: "ruin_06", type: "ruinedBuilding", x: -31, z: -12, width: 8, depth: 2, height: 3 },

    // Восточное разрушенное здание
    { id: "ruin_07", type: "ruinedBuilding", x: 40, z: -12, width: 26, depth: 2, height: 8 },
    { id: "ruin_08", type: "ruinedBuilding", x: 52, z: 0, width: 2, depth: 22, height: 6 },
    { id: "ruin_09", type: "ruinedBuilding", x: 28, z: -8, width: 2, depth: 6, height: 7 },
    { id: "ruin_10", type: "ruinedBuilding", x: 28, z: 8, width: 2, depth: 6, height: 4 },
    { id: "ruin_11", type: "ruinedBuilding", x: 49, z: 12, width: 8, depth: 2, height: 5 },
    { id: "ruin_12", type: "ruinedBuilding", x: 31, z: 12, width: 8, depth: 2, height: 3 },

    // Северная группа контейнеров
    {
        id: "container_01",
        type: "container",
        color: "red",
        x: -9, z: 22,
        width: 12, depth: 2.5, height: 2.6
    },
    {
        id: "container_02",
        type: "container",
        color: "blue",
        x: -9, z: 22, y: 2.6,
        width: 12, depth: 2.5, height: 2.6
    },
    {
        id: "container_03",
        type: "container",
        color: "green",
        rotation: 90,
        x: 14, z: 22,
        width: 12, depth: 2.5, height: 2.6
    },

    // Южная группа контейнеров
    {
        id: "container_04",
        type: "container",
        color: "red",
        rotation: 180,
        x: 9, z: -22,
        width: 12, depth: 2.5, height: 2.6
    },
    {
        id: "container_05",
        type: "container",
        color: "blue",
        rotation: 180,
        x: 9, z: -22, y: 2.6,
        width: 12, depth: 2.5, height: 2.6
    },
    {
        id: "container_06",
        type: "container",
        color: "green",
        rotation: 270,
        x: -14, z: -22,
        width: 12, depth: 2.5, height: 2.6
    },

    // Заграждения центральной площади
    { id: "barrier_01", type: "barrier", x: -12, z: 7, width: 6, depth: 0.8, height: 1.2 },
    { id: "barrier_02", type: "barrier", x: 12, z: -7, width: 6, depth: 0.8, height: 1.2 },

    // Заграждения боковых проездов
    { id: "barrier_03", type: "barrier", rotation: 90, x: -59, z: 5, width: 6, depth: 0.8, height: 1.2 },
    { id: "barrier_04", type: "barrier", rotation: 90, x: 59, z: -5, width: 6, depth: 0.8, height: 1.2 },

    // Заграждения северного квартала
    { id: "barrier_05", type: "barrier", x: -10, z: 42, width: 6, depth: 0.8, height: 1.2 },
    { id: "barrier_06", type: "barrier", x: 10, z: 75, width: 6, depth: 0.8, height: 1.2 },

    // Заграждения южного квартала
    { id: "barrier_07", type: "barrier", x: 10, z: -42, width: 6, depth: 0.8, height: 1.2 },
    { id: "barrier_08", type: "barrier", x: -10, z: -75, width: 6, depth: 0.8, height: 1.2 },
];

// Стартовые позиции танков
export const TANK_SPAWNS = [
    { id: "tank_1", x: -38, z: -85, rotation: 0 },
    { id: "tank_2", x: 38, z: 85, rotation: Math.PI },
];

// Возвращаем габариты препятствия после поворота
export function getObstacleDimensions(
    obstacle: ObstacleConfig
): { width: number; depth: number } {

    const rotation = obstacle.rotation ?? 0;

    const swapped =
        rotation === 90 || rotation === 270;

    return {
        width: swapped
            ? obstacle.depth
            : obstacle.width,

        depth: swapped
            ? obstacle.width
            : obstacle.depth
    };
}