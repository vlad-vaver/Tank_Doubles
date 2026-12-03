import {
    Scene,
    MeshBuilder,
    TransformNode,
    StandardMaterial,
    Color3,
    Vector3,
    Mesh,
    VertexData
} from "@babylonjs/core";

// Компоненты танка, доступные для управления
export interface Tank {
    root: TransformNode;
    turretPivot: TransformNode;
    gunPivot: TransformNode;
}

// Создаём корпус с наклонными бронелистами
function createHull(scene: Scene): Mesh {

    const mesh = new Mesh("hull", scene);

    const positions = [
        // Нижняя часть
        -1.5, -0.6, -3,
        1.5, -0.6, -3,
        1.5, -0.6, 3,
        -1.5, -0.6, 3,

        // Средняя часть
        -1.5, 0, -3,
        1.5, 0, -3,
        1.5, 0, 3,
        -1.5, 0, 3,

        // Верхняя часть
        -1.2, 0.6, -2.4,
        1.2, 0.6, -2.4,
        1.2, 0.6, 1.8,
        -1.2, 0.6, 1.8
    ];

    const indices = [
        // Днище
        0, 3, 2, 0, 2, 1,

        // Нижние бронелисты
        0, 1, 5, 0, 5, 4,
        1, 2, 6, 1, 6, 5,
        2, 3, 7, 2, 7, 6,
        3, 0, 4, 3, 4, 7,

        // Наклонные бронелисты
        4, 5, 9, 4, 9, 8,
        5, 6, 10, 5, 10, 9,
        6, 7, 11, 6, 11, 10,
        7, 4, 8, 7, 8, 11,

        // Верхняя поверхность
        8, 9, 10, 8, 10, 11
    ];

    const normals: number[] = [];

    VertexData.ComputeNormals(
        positions, indices, normals
    );

    const vertexData = new VertexData();

    vertexData.positions = positions;
    vertexData.indices = indices;
    vertexData.normals = normals;

    vertexData.applyToMesh(mesh);

    // Сохраняем чёткие грани бронелистов
    mesh.convertToFlatShadedMesh();

    return mesh;
}

// Объединяем статичные детали с одинаковым материалом
function mergeParts(
    parts: Mesh[],
    root: TransformNode,
    name: string
): void {
    const merged = Mesh.MergeMeshes(parts, true, true);

    if (merged) {
        merged.name = name;
        merged.parent = root;
    } else {
        // Сохраняем исходные детали, если объединение не удалось
        for (const part of parts) {
            part.parent = root;
        }
    }
}

// Создаём опорные катки
function createRoadWheels(
    scene: Scene,
    root: TransformNode
): void {

    const wheelMaterial = new StandardMaterial(
        "wheelMaterial", scene
    );

    wheelMaterial.diffuseColor = new Color3(
        0.05, 0.05, 0.05
    );

    wheelMaterial.specularColor = Color3.Black();

    const hubMaterial = new StandardMaterial(
        "hubMaterial", scene
    );

    hubMaterial.diffuseColor = new Color3(
        0.08, 0.08, 0.08
    );

    hubMaterial.specularColor = Color3.Black();

    const wheels: Mesh[] = [];
    const hubs: Mesh[] = [];

    for (const side of [-1, 1]) {

        for (let i = 0; i < 6; i++) {

            const z = -2.25 + i * 0.9;

            // Основная часть катка
            const wheel = MeshBuilder.CreateCylinder(
                "roadWheel",
                {
                    diameter: 0.72,
                    height: 0.18,
                    tessellation: 16
                },
                scene
            );

            wheels.push(wheel);
            wheel.rotation.z = Math.PI / 2;
            wheel.position.set(side * 1.8, 0.4, z);
            wheel.material = wheelMaterial;

            // Центральная ступица
            const hub = MeshBuilder.CreateCylinder(
                "wheelHub",
                {
                    diameter: 0.32,
                    height: 0.08,
                    tessellation: 12
                },
                scene
            );

            hubs.push(hub);
            hub.rotation.z = Math.PI / 2;
            hub.position.set(side * 1.91, 0.4, z);
            hub.material = hubMaterial;
        }
    }

    mergeParts(wheels, root, "roadWheels");
    mergeParts(hubs, root, "wheelHubs");
}

// Создаём гусеничные ленты
function createTracks(
    scene: Scene,
    root: TransformNode
): void {

    const material = new StandardMaterial(
        "trackMaterial", scene
    );

    material.diffuseColor = new Color3(
        0.12, 0.12, 0.12
    );

    material.specularColor = Color3.Black();

    // Создаём отдельный трак
    function createLink(
        x: number,
        y: number,
        z: number,
        angle: number
    ): Mesh {

        const link = MeshBuilder.CreateBox(
            "trackLink",
            {
                width: 0.7,
                height: 0.09,
                depth: 0.24
            },
            scene
        );

        link.position.set(x, y, z);
        link.rotation.x = angle;
        link.material = material;
        return link;
    }

    for (const side of [-1, 1]) {

        const links: Mesh[] = [];
        const x = side * 1.5;

        // Верхняя и нижняя части гусеницы
        for (let i = 0; i <= 20; i++) {

            const z = -2.25 + i * 0.225;

            links.push(createLink(x, 0.8, z, 0));
            links.push(createLink(x, 0.05, z, 0));
        }

        // Закругления спереди и сзади
        for (const end of [-1, 1]) {

            for (let i = 1; i < 6; i++) {

                const angle = Math.PI * i / 6;

                const y = 0.425 +
                    Math.cos(angle) * 0.375;

                const z = end * (
                    2.25 + Math.sin(angle) * 0.375
                );

                links.push(createLink(x, y, z, end * angle));
            }
        }

        mergeParts(links, root, side < 0 ? "leftTrack" : "rightTrack");
    }
}

// Создаём декоративные элементы башни
function createTurretDetails(
    scene: Scene,
    turretPivot: TransformNode,
    armorMaterial: StandardMaterial
): void {

    const darkMaterial = new StandardMaterial(
        "turretDetailsMaterial", scene
    );

    darkMaterial.diffuseColor = new Color3(
        0.08, 0.08, 0.08
    );

    darkMaterial.specularColor = Color3.Black();

    // Основание командирского люка
    const cupola = MeshBuilder.CreateCylinder(
        "cupola",
        {
            diameter: 0.65,
            height: 0.15,
            tessellation: 12
        },
        scene
    );

    cupola.parent = turretPivot;
    cupola.position.set(-0.4, 0.85, -0.3);
    cupola.material = armorMaterial;

    // Крышка люка
    const hatch = MeshBuilder.CreateCylinder(
        "commanderHatch",
        {
            diameter: 0.7,
            height: 0.07,
            tessellation: 12
        },
        scene
    );

    hatch.parent = turretPivot;
    hatch.position.set(-0.4, 0.96, -0.3);
    hatch.material = armorMaterial;

    // Смотровые приборы
    for (let i = 0; i < 3; i++) {

        const periscope = MeshBuilder.CreateBox(
            "periscope",
            {
                width: 0.16,
                height: 0.09,
                depth: 0.12
            },
            scene
        );

        periscope.parent = turretPivot;
        periscope.position.set(
            -0.2 + i * 0.2,
            0.845,
            0.45
        );

        periscope.material = darkMaterial;
    }

    // Основание антенны
    const antennaBase = MeshBuilder.CreateCylinder(
        "antennaBase",
        {
            diameter: 0.15,
            height: 0.12,
            tessellation: 8
        },
        scene
    );

    antennaBase.parent = turretPivot;
    antennaBase.position.set(0.5, 0.85, -0.5);
    antennaBase.material = darkMaterial;

    // Антенна
    const antenna = MeshBuilder.CreateCylinder(
        "antenna",
        {
            diameterTop: 0.015,
            diameterBottom: 0.035,
            height: 1.2,
            tessellation: 6
        },
        scene
    );

    antenna.parent = turretPivot;
    antenna.position.set(0.5, 1.5, -0.5);
    antenna.material = darkMaterial;

    // Объединяем статичные детали по материалам
    const details = [
        cupola,
        hatch,
        ...turretPivot.getChildMeshes().filter(
            mesh => mesh.name === "periscope"
        ),
        antennaBase,
        antenna
    ];

    for (const mesh of details) {
        mesh.isPickable = false;
    }

    for (const material of [armorMaterial, darkMaterial]) {

        const meshes = details.filter(
            mesh => mesh.material === material
        ) as Mesh[];

        const merged = Mesh.MergeMeshes(
            meshes, true, true
        );

        if (merged) {
            // Меняем родителя с сохранением мировых координат
            merged.setParent(turretPivot);
            merged.isPickable = false;
        }
    }
}

// Создаём декоративные элементы корпуса
function createHullDetails(
    scene: Scene,
    root: TransformNode,
    armorMaterial: StandardMaterial
): void {

    const darkMaterial = new StandardMaterial(
        "hullDetailsMaterial", scene
    );

    darkMaterial.diffuseColor = new Color3(
        0.08, 0.08, 0.08
    );

    darkMaterial.specularColor = Color3.Black();

    const details: Mesh[] = [];

    // Вспомогательная функция создания деталей
    function addBox(
        name: string,
        width: number,
        height: number,
        depth: number,
        x: number,
        y: number,
        z: number,
        material: StandardMaterial
    ): Mesh {

        const mesh = MeshBuilder.CreateBox(
            name,
            { width, height, depth },
            scene
        );

        mesh.parent = root;
        mesh.position.set(x, y, z);
        mesh.material = material;
        mesh.isPickable = false;

        details.push(mesh);

        return mesh;
    }

    // Люк механика-водителя
    addBox(
        "driverHatch",
        0.8, 0.08, 0.55,
        -0.5, 1.64, 1.4,
        armorMaterial
    );

    // Решётки двигателя
    for (const side of [-1, 1]) {

        for (let i = 0; i < 7; i++) {

            addBox(
                "engineGrille",
                0.85, 0.04, 0.055,
                side * 0.6,
                1.62,
                -1.5 - i * 0.12,
                darkMaterial
            );
        }
    }

    // Надгусеничные крылья
    for (const side of [-1, 1]) {

        addBox(
            "trackFender",
            0.8, 0.08, 5.4,
            side * 1.5, 0.92, 0,
            armorMaterial
        );
    }

    // Выхлопные трубы
    for (const side of [-1, 1]) {

        const exhaust = MeshBuilder.CreateCylinder(
            "exhaust",
            {
                diameter: 0.18,
                height: 0.6,
                tessellation: 8
            },
            scene
        );

        exhaust.parent = root;
        exhaust.rotation.x = Math.PI / 2;
        exhaust.position.set(
            side * 0.85, 0.85, -2.8
        );

        exhaust.material = darkMaterial;
        exhaust.isPickable = false;

        details.push(exhaust);
    }

    // Объединяем детали по материалам
    for (const material of [armorMaterial, darkMaterial]) {

        const meshes = details.filter(
            mesh => mesh.material === material
        );

        const merged = Mesh.MergeMeshes(
            meshes, true, true
        );

        if (merged) {
            merged.setParent(root);
            merged.isPickable = false;
        }
    }
}

// Создаём декоративные элементы орудия
function createGunDetails(
    scene: Scene,
    gunPivot: TransformNode,
    armorMaterial: StandardMaterial
): void {

    const details: Mesh[] = [];

    // Утолщение у основания ствола
    const sleeve = MeshBuilder.CreateCylinder(
        "gunSleeve",
        {
            diameter: 0.38,
            height: 0.7,
            tessellation: 12
        },
        scene
    );

    sleeve.parent = gunPivot;
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.z = 0.35;

    details.push(sleeve);

    // Соединительное кольцо
    const ring = MeshBuilder.CreateCylinder(
        "gunRing",
        {
            diameter: 0.32,
            height: 0.12,
            tessellation: 12
        },
        scene
    );

    ring.parent = gunPivot;
    ring.rotation.x = Math.PI / 2;
    ring.position.z = 1.8;

    details.push(ring);

    // Дульный тормоз
    const muzzleBrake = MeshBuilder.CreateBox(
        "muzzleBrake",
        {
            width: 0.48,
            height: 0.36,
            depth: 0.4
        },
        scene
    );

    muzzleBrake.parent = gunPivot;
    muzzleBrake.position.z = 2.8;

    details.push(muzzleBrake);

    // Назначаем материал
    for (const mesh of details) {
        mesh.material = armorMaterial;
        mesh.isPickable = false;
    }

    // Объединяем детали орудия
    const merged = Mesh.MergeMeshes(
        details, true, true
    );

    if (merged) {
        merged.setParent(gunPivot);
        merged.isPickable = false;
    }
}

// Создаём модель танка
export function createTank(scene: Scene): Tank {

    // Корневой объект для управления всем танком
    const tank = new TransformNode("tank", scene);

    // Создаём корпус
    const hull = createHull(scene);

    hull.parent = tank;
    hull.position.y = 1;

    // Материал корпуса
    const hullMaterial = new StandardMaterial("hullMaterial", scene);
    hullMaterial.diffuseColor = new Color3(0.3, 0.4, 0.2);

    hull.material = hullMaterial;


    createTracks(scene, tank);

    // Создаём ось вращения башни
    const turretPivot = new TransformNode("turretPivot", scene);
    turretPivot.parent = tank;
    turretPivot.position = new Vector3(0, 1.6, 0);

    // Создаём многогранную башню
    const turret = MeshBuilder.CreateCylinder(
        "turret",
        {
            height: 0.8,
            diameterTop: 1.8,
            diameterBottom: 2.4,
            tessellation: 8
        },
        scene
    );

    // Вытягиваем башню вдоль корпуса
    turret.scaling.z = 2.8 / 2.4;
    turret.rotation.y = Math.PI / 8;

    // Сохраняем выраженные грани брони
    turret.convertToFlatShadedMesh();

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

    // Маска орудия
    const gunMantlet = MeshBuilder.CreateBox(
        "gunMantlet",
        {
            width: 0.9,
            height: 0.55,
            depth: 0.8
        },
        scene
    );

    gunMantlet.parent = gunPivot;
    gunMantlet.position.z = -0.3;
    gunMantlet.material = turret.material;

    createRoadWheels(scene, tank);
    createTurretDetails(scene, turretPivot, hullMaterial);
    createHullDetails(scene, tank, hullMaterial);
    createGunDetails(scene, gunPivot, hullMaterial);

    // Возвращаем управляемые компоненты танка
    return {
        root: tank,
        turretPivot: turretPivot,
        gunPivot: gunPivot
    };
}