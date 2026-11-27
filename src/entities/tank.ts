import {
    Scene,
    MeshBuilder,
    TransformNode,
    StandardMaterial,
    Color3,
    Vector3
} from "@babylonjs/core";

// Компоненты танка, доступные для управления
export interface Tank {
    root: TransformNode;
    turretPivot: TransformNode;
    gunPivot: TransformNode;
}

// Создаём модель танка
export function createTank(scene: Scene): Tank {

    // Корневой объект для управления всем танком
    const tank = new TransformNode("tank", scene);

    // Создаём корпус
    const hull = MeshBuilder.CreateBox(
        "hull",
        { width: 3, height: 1.2, depth: 6 },
        scene
    );

    hull.parent = tank;
    hull.position.y = 1;

    // Материал корпуса
    const hullMaterial = new StandardMaterial("hullMaterial", scene);
    hullMaterial.diffuseColor = new Color3(0.3, 0.4, 0.2);

    hull.material = hullMaterial;

    // Создаём материал гусениц
    const trackMaterial = new StandardMaterial("trackMaterial", scene);
    trackMaterial.diffuseColor = new Color3(0.15, 0.15, 0.15);

    // Левая гусеница
    const leftTrack = MeshBuilder.CreateBox(
        "leftTrack",
        { width: 0.7, height: 0.8, depth: 6 },
        scene
    );

    leftTrack.parent = tank;
    leftTrack.position = new Vector3(-1.5, 0.4, 0);
    leftTrack.material = trackMaterial;

    // Правая гусеница
    const rightTrack = leftTrack.clone("rightTrack");
    rightTrack.position.x = 1.5;
    
    // Создаём ось вращения башни
    const turretPivot = new TransformNode("turretPivot", scene);
    turretPivot.parent = tank;
    turretPivot.position = new Vector3(0, 1.6, 0);

    // Создаём модель башни
    const turret = MeshBuilder.CreateBox(
        "turret",
        { width: 2.4, height: 0.8, depth: 2.8 },
        scene
    );

    turret.parent = turretPivot;
    turret.position.y = 0.4;
    turret.material = hullMaterial;

    // Создаём ось вертикального наведения орудия
    const gunPivot = new TransformNode("gunPivot", scene);
    gunPivot.parent = turretPivot;
    gunPivot.position = new Vector3(0, 0.4, 1.4);

    // Создаём ствол орудия
    const gun = MeshBuilder.CreateCylinder(
        "gun",
        { height: 3, diameter: 0.25, tessellation: 16 },
        scene
    );

    // Размещаем ствол горизонтально
    gun.parent = gunPivot;
    gun.rotation.x = Math.PI / 2;
    gun.position.z = 1.5;
    gun.material = hullMaterial;

    // Возвращаем управляемые компоненты танка
    return {
        root: tank,
        turretPivot: turretPivot,
        gunPivot: gunPivot
    };
}