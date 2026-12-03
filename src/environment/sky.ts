import {
    Scene,
    MeshBuilder,
    ShaderMaterial,
    Effect,
    Color3,
    Mesh
} from "@babylonjs/core";

// Создаём процедурное небо
export function createSky(scene: Scene): void {

    // Вершинный шейдер
    Effect.ShadersStore["skyGradientVertexShader"] = `
        precision highp float;

        attribute vec3 position;

        uniform mat4 worldViewProjection;

        varying vec3 vPosition;

        void main() {
            vPosition = position;

            gl_Position = worldViewProjection *
                vec4(position, 1.0);
        }
    `;

    // Пиксельный шейдер
    Effect.ShadersStore["skyGradientFragmentShader"] = `
        precision highp float;

        varying vec3 vPosition;

        uniform vec3 zenithColor;
        uniform vec3 horizonColor;
        uniform float time;

        // Псевдослучайные значения
float hash(vec2 p) {
    return fract(
        sin(dot(p, vec2(127.1, 311.7))) * 43758.5453
    );
}

// Плавный шум
float noise(vec2 p) {

    vec2 i = floor(p);
    vec2 f = fract(p);

    vec2 u = f * f * (3.0 - 2.0 * f);

    return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(
            hash(i + vec2(0.0, 1.0)),
            hash(i + vec2(1.0, 1.0)),
            u.x
        ),
        u.y
    );
}

// Многослойный шум для облаков
float fbm(vec2 p) {

    float value = 0.0;
    float amplitude = 0.5;

    for (int i = 0; i < 4; i++) {
        value += noise(p) * amplitude;
        p = p * 2.03 + vec2(17.0, 31.0);
        amplitude *= 0.5;
    }

    return value;
}

        void main() {

            vec3 direction = normalize(vPosition);

            float height = clamp(direction.y, 0.0, 1.0);

            float gradient = pow(height, 0.65);

            vec3 color = mix(
                horizonColor,
                zenithColor,
                gradient
            );

            // Проекция облаков на сферический небосвод
            vec2 cloudUV = direction.xz /
                (1.0 + direction.y);

            cloudUV *= 6.0;

            // Медленное движение облаков
            cloudUV += vec2(time * 0.04, time * 0.015);

// Формируем облака
float cloudNoise = fbm(cloudUV);

float clouds = smoothstep(
    0.46,
    0.68,
    cloudNoise
);

// Плавное растворение облаков у горизонта
clouds *= smoothstep(
    0.08,
    0.35,
    direction.y
);

// Цвет облаков
vec3 cloudColor = mix(
    vec3(0.78, 0.81, 0.84),
    vec3(0.98, 0.97, 0.94),
    smoothstep(0.46, 0.75, cloudNoise)
);

color = mix(color, cloudColor, clouds * 0.9);

            gl_FragColor = vec4(color, 1.0);
        }
    `;

    // Материал неба
    const material = new ShaderMaterial(
        "skyMaterial",
        scene,
        {
            vertex: "skyGradient",
            fragment: "skyGradient"
        },
        {
            attributes: ["position"],
            uniforms: [
                "worldViewProjection",
                "zenithColor",
                "horizonColor",
                "time"
            ]
        }
    );

    material.setColor3(
        "zenithColor",
        new Color3(0.30, 0.52, 0.76)
    );

    material.setColor3(
        "horizonColor",
        new Color3(0.78, 0.84, 0.88)
    );

    material.backFaceCulling = false;
    material.disableDepthWrite = true;

    // Сфера небосвода
    const sky = MeshBuilder.CreateSphere(
        "sky",
        {
            diameter: 1800,
            segments: 64,
            sideOrientation: Mesh.BACKSIDE
        },
        scene
    );

    sky.material = material;
    sky.infiniteDistance = true;
    sky.isPickable = false;
    sky.receiveShadows = false;

    // Обновляем время для анимации облаков
    let time = 0;

    material.setFloat("time", time);

    scene.onBeforeRenderObservable.add(() => {

        time += scene.getEngine().getDeltaTime() / 1000;

        material.setFloat("time", time);
    });
}