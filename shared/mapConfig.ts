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
    {
        id: "obstacle_1",
        x: 10,
        z: 0,
        width: 5,
        depth: 5,
        height: 4
    }
];