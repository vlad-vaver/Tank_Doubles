// Доступные роли членов экипажа
export type CrewRole = "driver" | "gunner";

// Принадлежность игрока к экипажу
export interface CrewMember {
    tankId: string;
    role: CrewRole;
}