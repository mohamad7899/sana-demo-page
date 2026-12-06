import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
const h = (...shapes)=>shapes.map((shape)=>`h_expressions.${shape}_h`);
const H_EXPRESSIONS = {
    viseme_sil: [],
    viseme_PP: h("MPB_Up", "MPB_Down"),
    viseme_FF: h("FV"),
    viseme_TH: h("TD_I"),
    viseme_DD: h("TD_I"),
    viseme_kk: h("KG"),
    viseme_CH: h("SH_CH"),
    viseme_SS: h("S"),
    viseme_nn: h("TD_I"),
    viseme_RR: h("UH_OO"),
    viseme_aa: h("AE_AA"),
    viseme_E: h("Ax_E"),
    viseme_I: h("TD_I"),
    viseme_O: h("AO_a"),
    viseme_U: h("UW_U"),
    eyeBlinkLeft: h("LeyeClose"),
    eyeBlinkRight: h("ReyeClose"),
    browInnerUp: h("LbrowUp", "RbrowUp"),
    jawOpen: h("MouthOpen"),
    mouthPucker: h("Kiss"),
    mouthFunnel: [],
    mouthRollLower: [],
    mouthClose: [],
    mouthPressLeft: [],
    mouthPressRight: []
};
const VISEME_GAIN = {
    aa: 0.52,
    E: 0.95,
    I: 0.95,
    O: 0.72,
    U: 1,
    PP: 1.1,
    FF: 1.1,
    TH: 0.75,
    DD: 0.7,
    kk: 0.7,
    nn: 0.7
};
const ROUNDING = {
    mouthPucker: {
        U: 1.2,
        O: 0.77,
        RR: 0.83,
        CH: 0.58
    },
    mouthFunnel: {
        U: 0.9,
        O: 1.15,
        RR: 0.64,
        CH: 1.09
    },
    mouthRollLower: {
        U: 0.26
    },
    mouthClose: {
        U: 0.26
    }
};
const LIP_PRESS = {
    mouthPressLeft: 0.35,
    mouthPressRight: 0.35
};
const JAW_LEVEL = 0.1;
const LIP_SLEW_MS = 160;
const CLOSURE_SLEW_MS = 80;
const CLOSURE_MORPHS = new Set([
    "viseme_PP",
    "viseme_FF",
    "mouthPressLeft",
    "mouthPressRight"
]);
const VISEMES = [
    "aa",
    "E",
    "I",
    "O",
    "U",
    "PP",
    "SS",
    "TH",
    "DD",
    "FF",
    "kk",
    "nn",
    "RR",
    "CH",
    "sil"
];
const BLINK_INTERVAL_S = {
    speaking: [
        1.8,
        4.5
    ],
    listening: [
        2.5,
        6
    ],
    thinking: [
        1.5,
        4
    ]
};
const BLINK_S = 0.2;
const BROW = {
    speaking: 0,
    listening: 0.05,
    thinking: 0.15
};
const BROW_EASE_MS = 700;
const BROW_SMOOTHING_MS = 45;
const rand = (min, max)=>min + Math.random() * (max - min);
const FRAME_HEIGHT_M = 0.98;
const MIN_FRAME_WIDTH_M = 0.62;
const FACE_Y_IN_FRAME = 0.23;
function faceCenter(root, meshes, targets) {
    const box = new THREE.Box3();
    const vertex = new THREE.Vector3();
    for (const mesh of meshes){
        for (const name of [
            "eyeBlinkLeft",
            "eyeBlinkRight",
            "jawOpen"
        ].flatMap(targets)){
            const delta = mesh.geometry.morphAttributes.position?.[mesh.morphTargetDictionary?.[name] ?? -1];
            if (!delta) continue;
            for(let i = 0; i < delta.count; i += 1){
                if (Math.abs(delta.getX(i)) + Math.abs(delta.getY(i)) + Math.abs(delta.getZ(i)) < 1e-4) continue;
                box.expandByPoint(mesh.localToWorld(mesh.getVertexPosition(i, vertex)));
            }
        }
    }
    if (!box.isEmpty()) return box.getCenter(new THREE.Vector3());
    const head = root.getObjectByName("Head");
    if (head) return head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.05, 0));
    const whole = new THREE.Box3().setFromObject(root);
    const center = whole.getCenter(new THREE.Vector3());
    return new THREE.Vector3(center.x, whole.max.y - FRAME_HEIGHT_M * 0.4, center.z);
}
function refineMaterial(mesh, source) {
    if (!(source instanceof THREE.MeshStandardMaterial) || source.roughnessMap || !/^[fm]\d+_(head|body)$/.test(source.name)) return source;
    const material = new THREE.MeshPhysicalMaterial();
    if (source instanceof THREE.MeshPhysicalMaterial) material.copy(source);
    else THREE.MeshStandardMaterial.prototype.copy.call(material, source);
    material.metalness = 0;
    material.roughness = 0.82;
    material.specularIntensity = 0.45;
    if (source.name.endsWith("_head")) {
        const skinned = mesh;
        const indices = mesh.geometry.getAttribute("skinIndex");
        const weights = mesh.geometry.getAttribute("skinWeight");
        const eyeBones = new Set(skinned.skeleton?.bones.flatMap((bone, index)=>/eye$/i.test(bone.name) ? [
                index
            ] : []) ?? []);
        let eyeVertices = 0;
        if (indices && weights) {
            for(let i = 0; i < indices.count; i += 1){
                for(let c = 0; c < 4; c += 1){
                    if (eyeBones.has(indices.getComponent(i, c)) && weights.getComponent(i, c) > 0.5) {
                        eyeVertices += 1;
                        break;
                    }
                }
            }
        }
        const eye = !!indices && eyeVertices > indices.count / 2;
        const blink = mesh.geometry.morphAttributes.position?.[mesh.morphTargetDictionary?.eyeBlinkLeft ?? -1];
        let skin = false;
        if (blink) {
            for(let i = 0; i < blink.count && !skin; i += 1){
                skin = Math.abs(blink.getX(i)) + Math.abs(blink.getY(i)) + Math.abs(blink.getZ(i)) > 1e-4;
            }
        }
        material.roughness = eye ? 0.22 : skin ? 0.62 : 0.72;
        material.specularIntensity = eye ? 0.6 : 0.35;
        material.clearcoat = eye ? 0.25 : 0;
        material.clearcoatRoughness = 0.12;
        if (eye) material.normalScale.multiplyScalar(0.2);
    }
    return material;
}
function disposeObject(root) {
    const resources = new Set();
    root.traverse((child)=>{
        const mesh = child;
        if (!mesh.isMesh) return;
        resources.add(mesh.geometry);
        for (const material of Array.isArray(mesh.material) ? mesh.material : [
            mesh.material
        ]){
            resources.add(material);
            for (const value of Object.values(material))if (value instanceof THREE.Texture) resources.add(value);
        }
    });
    for (const resource of resources)resource.dispose();
}
export class AvatarRenderer {
    container;
    getFrame;
    renderer;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(22, 1, 0.1, 10);
    pmrem;
    keyLight = new THREE.RectAreaLight(0xfff3e8, 4, 0.8, 1.1);
    fillLight = new THREE.RectAreaLight(0xe5efff, 1, 1.2, 1.5);
    resizeObserver;
    clock = new THREE.Clock();
    model = null;
    faceMeshes = [];
    face = null;
    morphMap = {};
    frame = 0;
    loadId = 0;
    disposed = false;
    blinkAt = -1;
    nextBlinkAt = 2;
    brow = BROW.listening;
    head = null;
    headBase = new THREE.Quaternion();
    torso = null;
    torsoBase = new THREE.Quaternion();
    gazeX = 0;
    gazeY = 0;
    nextGazeAt = 0;
    pointerX = 0;
    pointerY = 0;
    pointerActive = false;
    reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    onPointer = (event)=>{
        if (event.pointerType === "touch") return;
        const r = this.container.getBoundingClientRect();
        this.pointerX = THREE.MathUtils.clamp((event.clientX - r.left) / r.width * 2 - 1, -1, 1);
        this.pointerY = THREE.MathUtils.clamp((event.clientY - r.top) / r.height * 2 - 1, -1, 1);
        this.pointerActive = true;
    };
    onLeave = ()=>{
        this.pointerActive = false;
    };
    constructor(container, getFrame){
        this.container = container;
        this.getFrame = getFrame;
        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 0.95;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        Object.assign(this.renderer.domElement.style, {
            display: "block",
            width: "100%",
            height: "100%"
        });
        container.appendChild(this.renderer.domElement);
        this.pmrem = new THREE.PMREMGenerator(this.renderer);
        this.scene.environment = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        this.scene.environmentIntensity = 0.35;
        RectAreaLightUniformsLib.init();
        this.scene.add(this.keyLight, this.fillLight);
        container.addEventListener("pointermove", this.onPointer);
        container.addEventListener("pointerleave", this.onLeave);
        this.resizeObserver = new ResizeObserver(()=>this.resize());
        this.resizeObserver.observe(container);
        this.resize();
        this.frame = requestAnimationFrame(this.tick);
    }
    load(url, morphTargets = {}) {
        const id = ++this.loadId;
        return new Promise((resolve, reject)=>{
            new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(url, (gltf)=>{
                if (this.disposed || id !== this.loadId) {
                    disposeObject(gltf.scene);
                    resolve();
                    return;
                }
                if (this.model) {
                    this.scene.remove(this.model);
                    disposeObject(this.model);
                }
                this.model = gltf.scene;
                this.scene.add(gltf.scene);
                this.faceMeshes = [];
                const replaced = new Set();
                const anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
                gltf.scene.traverse((child)=>{
                    const mesh = child;
                    if (!mesh.isMesh) return;
                    if (mesh.morphTargetDictionary) this.faceMeshes.push(mesh);
                    const refine = (material)=>{
                        const refined = refineMaterial(mesh, material);
                        if (refined !== material) replaced.add(material);
                        return refined;
                    };
                    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(refine) : refine(mesh.material);
                    for (const material of Array.isArray(mesh.material) ? mesh.material : [
                        mesh.material
                    ]){
                        if (!(material instanceof THREE.MeshStandardMaterial)) continue;
                        for (const texture of [
                            material.map,
                            material.normalMap,
                            material.roughnessMap
                        ]){
                            if (texture) texture.anisotropy = anisotropy;
                        }
                    }
                });
                for (const material of replaced)material.dispose();
                const has = (name)=>this.faceMeshes.some((mesh)=>mesh.morphTargetDictionary?.[name] !== undefined);
                this.morphMap = {
                    ...has("h_expressions.AE_AA_h") ? H_EXPRESSIONS : {},
                    ...morphTargets
                };
                if (!this.targets("viseme_aa").some(has)) {
                    console.warn(`talking-avatar: ${url} has no Oculus viseme morph targets (viseme_aa, viseme_PP, …); the mouth won't move`);
                }
                gltf.scene.updateMatrixWorld(true);
                // Lower the A-pose arms into a natural resting stance using world-space rotations.
                for (const [name, angle] of [["Bip01_L_UpperArm", -.62], ["Bip01_R_UpperArm", .62]]) {
                    const arm = gltf.scene.getObjectByName(name);
                    if (!arm?.parent) continue;
                    const parent = arm.parent.getWorldQuaternion(new THREE.Quaternion());
                    const delta = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle);
                    arm.quaternion.copy(parent.clone().invert().multiply(delta).multiply(parent).multiply(arm.quaternion));
                }
                gltf.scene.updateMatrixWorld(true);
                this.head = gltf.scene.getObjectByName("Head") ?? null;
                this.torso = gltf.scene.getObjectByName("Bip01_Spine2") ?? null;
                if (this.head) this.headBase.copy(this.head.quaternion);
                if (this.torso) this.torsoBase.copy(this.torso.quaternion);
                this.face = faceCenter(gltf.scene, this.faceMeshes, (name)=>this.targets(name));
                this.keyLight.position.copy(this.face).add(new THREE.Vector3(-0.8, 0.5, 1.2));
                this.keyLight.lookAt(this.face);
                this.fillLight.position.copy(this.face).add(new THREE.Vector3(0.9, 0.15, 1));
                this.fillLight.lookAt(this.face);
                this.frameFace();
                resolve();
            }, undefined, (error)=>{
                const reason = error instanceof Error ? error.message : String(error);
                reject(new Error(`talking-avatar: couldn't load avatar ${url} (${reason}). If the browser console shows a CORS ` + "error, the avatar's server must send Access-Control-Allow-Origin for this page's origin."));
            });
        });
    }
    dispose() {
        this.disposed = true;
        cancelAnimationFrame(this.frame);
        this.resizeObserver.disconnect();
        this.container.removeEventListener("pointermove", this.onPointer);
        this.container.removeEventListener("pointerleave", this.onLeave);
        if (this.model) disposeObject(this.model);
        this.scene.environment?.dispose();
        this.pmrem.dispose();
        this.renderer.dispose();
        this.renderer.domElement.remove();
    }
    tick = ()=>{
        const dtMs = Math.min(this.clock.getDelta(), 0.05) * 1000;
        const { visemes, mode } = this.getFrame();
        this.applyMouth(visemes, dtMs);
        this.applyBlinkAndBrows(mode, dtMs);
        this.applyPresence(mode, dtMs);
        this.renderer.render(this.scene, this.camera);
        this.frame = requestAnimationFrame(this.tick);
    };
    targets(name) {
        const mapped = this.morphMap[name];
        return mapped === undefined ? [
            name
        ] : Array.isArray(mapped) ? mapped : [
            mapped
        ];
    }
    applyMouth(weights, dtMs) {
        const slew = (name, value)=>{
            const maxStep = dtMs / (CLOSURE_MORPHS.has(name) ? CLOSURE_SLEW_MS : LIP_SLEW_MS);
            for (const target of this.targets(name)){
                for (const mesh of this.faceMeshes){
                    const index = mesh.morphTargetDictionary?.[target];
                    const influences = mesh.morphTargetInfluences;
                    if (index === undefined || !influences) continue;
                    influences[index] += THREE.MathUtils.clamp(value - influences[index], -maxStep, maxStep);
                }
            }
        };
        for (const viseme of VISEMES)slew(`viseme_${viseme}`, (weights[viseme] ?? 0) * (VISEME_GAIN[viseme] ?? 1));
        for (const [name, gains] of Object.entries(ROUNDING)){
            slew(name, Math.min(1, Object.entries(gains).reduce((sum, [viseme, gain])=>sum + gain * (weights[viseme] ?? 0), 0)));
        }
        for (const [name, press] of Object.entries(LIP_PRESS))slew(name, Math.min(1, press * (weights.PP ?? 0)));
        const vowelOpen = Math.max(weights.aa ?? 0, weights.E ?? 0, weights.I ?? 0, weights.O ?? 0, weights.U ?? 0);
        slew("jawOpen", JAW_LEVEL * vowelOpen * (1 - (weights.PP ?? 0)));
    }
    applyBlinkAndBrows(mode, dtMs) {
        const t = this.clock.elapsedTime;
        if (t >= this.nextBlinkAt) {
            this.blinkAt = t;
            this.nextBlinkAt = t + BLINK_S + rand(...BLINK_INTERVAL_S[mode]);
        }
        const progress = (t - this.blinkAt) / BLINK_S;
        const blink = progress >= 1 ? 0 : progress < 0.35 ? progress / 0.35 : 1 - (progress - 0.35) / 0.65;
        this.setMorph("eyeBlinkLeft", blink, 1);
        this.setMorph("eyeBlinkRight", blink, 1);
        this.brow += (BROW[mode] - this.brow) * (1 - Math.exp(-dtMs / BROW_EASE_MS));
        this.setMorph("browInnerUp", this.brow, 1 - Math.exp(-dtMs / BROW_SMOOTHING_MS));
    }
    setMorph(name, value, speed) {
        for (const target of this.targets(name)){
            for (const mesh of this.faceMeshes){
                const index = mesh.morphTargetDictionary?.[target];
                const influences = mesh.morphTargetInfluences;
                if (index === undefined || !influences) continue;
                influences[index] = THREE.MathUtils.lerp(influences[index], value, speed);
            }
        }
    }
    applyPresence(mode, dtMs) {
        const t = this.clock.elapsedTime;
        if (!this.reduceMotion && t >= this.nextGazeAt) {
            this.gazeX = rand(-.32, .32);
            this.gazeY = rand(-.22, .22);
            this.nextGazeAt = t + rand(1.8, 4.2);
        }
        const x = this.reduceMotion ? 0 : this.pointerActive ? this.pointerX * .48 : this.gazeX;
        const y = this.reduceMotion ? 0 : this.pointerActive ? this.pointerY * .36 : this.gazeY;
        const speed = 1 - Math.exp(-dtMs / 130);
        this.setMorph("eyeLookInLeft", Math.max(0, x), speed);
        this.setMorph("eyeLookOutRight", Math.max(0, x), speed);
        this.setMorph("eyeLookOutLeft", Math.max(0, -x), speed);
        this.setMorph("eyeLookInRight", Math.max(0, -x), speed);
        for (const side of [
            "Left",
            "Right"
        ]){
            this.setMorph("eyeLookDown" + side, Math.max(0, y), speed);
            this.setMorph("eyeLookUp" + side, Math.max(0, -y), speed);
        }
        if (this.reduceMotion) return;
        const motion = (bone, base, pitch, yaw, roll)=>{
            if (!bone?.parent) return;
            const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
            const delta = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, "XYZ"));
            const target = parent.clone().invert().multiply(delta).multiply(parent).multiply(base);
            bone.quaternion.slerp(target, 1 - Math.exp(-dtMs / 480));
        };
        const speaking = mode === "speaking" ? 1 : 0;
        motion(this.torso, this.torsoBase, Math.sin(t * 1.2) * .012, Math.sin(t * .51) * .013, Math.sin(t * .77) * .008);
        motion(this.head, this.headBase, Math.sin(t * 1.45) * .018 + speaking * Math.sin(t * 2.1) * .025, x * .13 + Math.sin(t * .69) * .027, Math.sin(t * .81) * .022);
    }
    frameFace() {
        if (!this.face) return;
        const { camera, face } = this;
        const height = Math.max(FRAME_HEIGHT_M, MIN_FRAME_WIDTH_M / camera.aspect);
        const distance = height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const centerY = face.y - (0.5 - FACE_Y_IN_FRAME) * height;
        camera.position.set(face.x, centerY, face.z + distance);
        camera.lookAt(face.x, centerY, face.z);
    }
    resize() {
        const { clientWidth: width, clientHeight: height } = this.container;
        if (!width || !height) return;
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.frameFace();
    }
}
