const VISEME_TO_OCULUS = [
    "sil",
    "aa",
    "aa",
    "O",
    "E",
    "E",
    "I",
    "U",
    "O",
    "aa",
    "O",
    "aa",
    "kk",
    "RR",
    "nn",
    "SS",
    "CH",
    "TH",
    "FF",
    "DD",
    "kk",
    "PP"
];
const TONGUE_ONLY_IDS = new Set([
    12,
    14,
    19,
    20
]);
const LIP_HEAVY_IDS = new Set([
    7,
    8,
    10,
    16
]);
const CLOSURES = new Set([
    "PP",
    "FF"
]);
const ONSET_MS = 80;
const LIP_HEAVY_ONSET_MS = 95;
const HOLD_FRACTION = 0.7;
const LOOK_MS = 250;
const NARROW_JAW = 0.25;
const VISEME_LEVEL = 0.78;
const CLOSURE_LEVEL = 0.9;
export function buildSegments(events) {
    const items = events.map(({ id, ms })=>({
            viseme: VISEME_TO_OCULUS[id] ?? "sil",
            ms,
            tongue: TONGUE_ONLY_IDS.has(id),
            lipHeavy: LIP_HEAVY_IDS.has(id),
            level: 1
        }));
    const blocks = (i)=>items[i].viseme === "sil" || CLOSURES.has(items[i].viseme);
    items.forEach((item, i)=>{
        if (!item.tongue) return;
        let source = null;
        for(let j = i + 1; j < items.length && items[j].ms - item.ms <= LOOK_MS && !blocks(j); j += 1){
            if (!items[j].tongue) {
                source = j;
                break;
            }
        }
        for(let j = i - 1; source === null && j >= 0 && item.ms - items[j].ms <= LOOK_MS && !blocks(j); j -= 1){
            if (!items[j].tongue) source = j;
        }
        if (source !== null) {
            item.viseme = items[source].viseme;
            item.lipHeavy = items[source].lipHeavy;
            item.level = NARROW_JAW;
        }
    });
    const segments = [];
    items.forEach((item, i)=>{
        const end = items[i + 1]?.ms ?? Number.POSITIVE_INFINITY;
        const last = segments[segments.length - 1];
        if (last && last.viseme === item.viseme && last.level === item.level) {
            last.end = end;
            last.lipHeavy ||= item.lipHeavy;
        } else {
            segments.push({
                viseme: item.viseme,
                start: item.ms,
                end,
                lipHeavy: item.lipHeavy,
                level: item.level
            });
        }
    });
    return segments;
}
const smoothstep = (x)=>x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
function activation(segment, t) {
    const ramp = segment.lipHeavy ? LIP_HEAVY_ONSET_MS : ONSET_MS;
    const holdEnd = segment.start + HOLD_FRACTION * (segment.end - segment.start);
    if (t < segment.start) return smoothstep((t - (segment.start - ramp)) / ramp);
    if (t <= holdEnd) return 1;
    return smoothstep(1 - (t - holdEnd) / ramp);
}
export function mouthAt(segments, t) {
    const weights = {};
    let total = 0;
    let closure = 0;
    const active = [];
    for (const segment of segments){
        if (segment.start - LIP_HEAVY_ONSET_MS > t) break;
        const a = activation(segment, t);
        if (a <= 0) continue;
        if (CLOSURES.has(segment.viseme)) {
            weights[segment.viseme] = Math.max(weights[segment.viseme] ?? 0, a * CLOSURE_LEVEL);
            closure = Math.max(closure, a);
        } else {
            active.push([
                segment,
                a
            ]);
            total += a;
        }
    }
    const scale = (1 - closure) / Math.max(1, total);
    for (const [segment, a] of active){
        if (segment.viseme === "sil") continue;
        weights[segment.viseme] = (weights[segment.viseme] ?? 0) + a * segment.level * VISEME_LEVEL * scale;
    }
    return weights;
}
const SPEAKING_HOLD_MS = 400;
export function isSpeakingAt(events, t) {
    for(let i = events.length - 1; i >= 0; i -= 1){
        if (events[i].ms > t) continue;
        if (events[i].id !== 0) return true;
        return i > 0 && t - events[i].ms < SPEAKING_HOLD_MS;
    }
    return false;
}
