import { DriverInput } from "../controllers/driverController";
import { GunnerInput } from "../controllers/gunnerController";

// Команды управления отдельным танком
export interface TankControls {
    driverInput: DriverInput;
    gunnerInput: GunnerInput | null;

    lastDriverInput: number;
    lastGunnerInput: number;
}