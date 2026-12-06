import { buildSegments, isSpeakingAt, mouthAt } from "./coarticulation.js";
import { AvatarRenderer } from "./renderer.js";
import { VisemeDetector } from "./visemeDetector.js";
import { parseVisemeModel } from "./visemeModel.js";
const __VERSION__ = "0.3.0";
const PACKAGE_CDN = "https://cdn.jsdelivr.net/gh/InterviewFlowAI/talking-avatar@11d62bb3c2eae75556380ed0ce9b01ce200e4865";
export const DEFAULT_MODEL_URL = `${PACKAGE_CDN}/model/viseme-model.bin`;
export const AVATARS = {
    female: `${PACKAGE_CDN}/avatars/female.glb`,
    male: `${PACKAGE_CDN}/avatars/male.glb`
};
const DEFAULT_STREAM_DELAY_MS = 150;
const SPEAK_START_MS = 50;
const HISTORY_MS = 5000;
const STREAM_GAP_S = 0.02;
const ANALYSIS_CHUNK_S = 1;
const CAPTURE_PROCESSOR = "talking-avatar-capture";
const CAPTURE_WORKLET = `
class Capture extends AudioWorkletProcessor {
  constructor() { super(); this.block = new Float32Array(1024); this.filled = 0; this.time = 0; }
  send() {
    this.port.postMessage({ time: this.time, samples: this.block.slice(0, this.filled) });
    this.filled = 0;
  }
  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (!input) return true;
    if (this.filled + input.length > this.block.length) this.send();
    if (this.filled === 0) this.time = currentTime;
    this.block.set(input, this.filled);
    this.filled += input.length;
    if (this.filled === this.block.length) this.send();
    return true;
  }
}
registerProcessor("${CAPTURE_PROCESSOR}", Capture);
`;
const models = new Map();
function loadModel(url) {
    let model = models.get(url);
    if (!model) {
        model = fetch(url).then((res)=>{
            if (!res.ok) throw new Error(`talking-avatar: viseme model ${url}: HTTP ${res.status}`);
            return res.arrayBuffer();
        }).then(parseVisemeModel);
        model.catch(()=>models.delete(url));
        models.set(url, model);
    }
    return model;
}
export class TalkingAvatar {
    ready;
    renderer;
    modelUrl;
    streamDelayS;
    onError;
    context = null;
    contextReady = null;
    events = [];
    segments = null;
    stream = null;
    speech = null;
    streamToken = 0;
    speechToken = 0;
    status = "listening";
    disposed = false;
    constructor(options){
        this.modelUrl = options.modelUrl ?? DEFAULT_MODEL_URL;
        this.streamDelayS = (options.streamDelayMs ?? DEFAULT_STREAM_DELAY_MS) / 1000;
        this.onError = options.onError ?? ((error)=>console.error(error));
        this.renderer = new AvatarRenderer(options.container, ()=>this.frameNow());
        this.ready = this.setAvatar(options.avatarUrl ?? AVATARS.female, options.morphTargets);
        this.ready.catch(()=>{});
        loadModel(this.modelUrl).catch((error)=>this.onError(error));
    }
    setStatus(status) {
        this.status = status;
    }
    setAvatar(url, morphTargets) {
        return this.renderer.load(url, morphTargets).catch((error)=>{
            this.onError(error);
            throw error;
        });
    }
    async attachStream(stream) {
        this.detachStream();
        if (!stream.getAudioTracks().length) throw new Error("talking-avatar: the stream has no audio track");
        const token = ++this.streamToken;
        const [context, model] = await Promise.all([
            this.audioContext(),
            loadModel(this.modelUrl)
        ]);
        if (token !== this.streamToken || this.disposed) return;
        const element = new Audio();
        element.muted = true;
        element.srcObject = stream;
        element.play().catch(()=>{});
        const source = context.createMediaStreamSource(stream);
        const delay = context.createDelay(Math.max(1, this.streamDelayS * 2));
        delay.delayTime.value = this.streamDelayS;
        source.connect(delay).connect(context.destination);
        const capture = new AudioWorkletNode(context, CAPTURE_PROCESSOR, {
            numberOfOutputs: 0,
            channelCount: 1,
            channelCountMode: "explicit",
            channelInterpretation: "speakers"
        });
        source.connect(capture);
        const attached = {
            source,
            delay,
            capture,
            element,
            detector: null,
            expectedTime: 0
        };
        capture.port.onmessage = ({ data })=>{
            if (this.stream !== attached) return;
            try {
                if (!attached.detector || Math.abs(data.time - attached.expectedTime) > STREAM_GAP_S) {
                    attached.detector?.flush();
                    const heardAtMs = (data.time + this.streamDelayS) * 1000;
                    attached.detector = new VisemeDetector(model, context.sampleRate, heardAtMs, (event)=>this.addEvent(event));
                }
                attached.detector.push(data.samples);
                attached.expectedTime = data.time + data.samples.length / context.sampleRate;
            } catch (error) {
                this.onError(error);
            }
        };
        this.stream = attached;
    }
    detachStream() {
        this.streamToken += 1;
        const attached = this.stream;
        if (!attached) return;
        this.stream = null;
        attached.capture.port.onmessage = null;
        attached.source.disconnect();
        attached.delay.disconnect();
        attached.capture.disconnect();
        attached.element.srcObject = null;
        this.events = [];
        this.segments = null;
    }
    async speak(audio) {
        this.stopSpeaking();
        const token = ++this.speechToken;
        let bytes;
        if (typeof audio === "string") {
            const res = await fetch(audio);
            if (!res.ok) throw new Error(`talking-avatar: ${audio}: HTTP ${res.status}`);
            bytes = await res.arrayBuffer();
        } else {
            bytes = audio instanceof Blob ? await audio.arrayBuffer() : audio.slice(0);
        }
        const [context, model] = await Promise.all([
            this.audioContext(),
            loadModel(this.modelUrl)
        ]);
        const buffer = await context.decodeAudioData(bytes);
        const mono = new Float32Array(buffer.length);
        for(let c = 0; c < buffer.numberOfChannels; c += 1){
            const channel = buffer.getChannelData(c);
            for(let i = 0; i < mono.length; i += 1)mono[i] += channel[i] / buffer.numberOfChannels;
        }
        const clipEvents = [];
        const detector = new VisemeDetector(model, buffer.sampleRate, 0, (event)=>clipEvents.push(event));
        const chunk = Math.round(buffer.sampleRate * ANALYSIS_CHUNK_S);
        for(let i = 0; i < mono.length; i += chunk){
            detector.push(mono.subarray(i, i + chunk));
            await new Promise((resolve)=>setTimeout(resolve));
            if (token !== this.speechToken || this.disposed) return;
        }
        detector.flush();
        const startAt = context.currentTime + SPEAK_START_MS / 1000;
        for (const event of clipEvents)this.addEvent({
            id: event.id,
            ms: startAt * 1000 + event.ms
        });
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(context.destination);
        const ended = new Promise((resolve)=>{
            source.onended = ()=>resolve();
        });
        source.start(startAt);
        this.speech = source;
        await ended;
        if (this.speech === source) this.speech = null;
    }
    stopSpeaking() {
        this.speechToken += 1;
        const source = this.speech;
        if (!source) return;
        this.speech = null;
        source.stop();
        source.disconnect();
        this.events = [];
        this.segments = null;
    }
    dispose() {
        if (this.disposed) return;
        this.disposed = true;
        this.stopSpeaking();
        this.detachStream();
        this.renderer.dispose();
        void this.context?.close();
    }
    async audioContext() {
        this.contextReady ??= (async ()=>{
            const context = new AudioContext({
                latencyHint: "interactive"
            });
            const url = URL.createObjectURL(new Blob([
                CAPTURE_WORKLET
            ], {
                type: "text/javascript"
            }));
            try {
                await context.audioWorklet.addModule(url);
            } catch (error) {
                void context.close();
                throw error;
            } finally{
                URL.revokeObjectURL(url);
            }
            this.context = context;
            return context;
        })().catch((error)=>{
            this.contextReady = null;
            throw error;
        });
        const context = await this.contextReady;
        if (context.state === "suspended") await context.resume();
        return context;
    }
    addEvent(event) {
        const { events } = this;
        let i = events.length;
        while(i > 0 && events[i - 1].ms > event.ms)i -= 1;
        events.splice(i, 0, event);
        const cutoff = this.heardMs() - HISTORY_MS;
        let drop = 0;
        while(drop + 1 < events.length && events[drop + 1].ms < cutoff)drop += 1;
        if (drop) events.splice(0, drop);
        this.segments = null;
    }
    heardMs() {
        const { context } = this;
        if (!context) return 0;
        const stamp = context.state === "running" ? context.getOutputTimestamp?.() : undefined;
        if (stamp?.contextTime && stamp.performanceTime) {
            return stamp.contextTime * 1000 + (performance.now() - stamp.performanceTime);
        }
        return (context.currentTime - (context.outputLatency || 0)) * 1000;
    }
    frameNow() {
        if (!this.events.length) return {
            visemes: {},
            mode: this.status
        };
        const now = this.heardMs();
        this.segments ??= buildSegments(this.events);
        return {
            visemes: mouthAt(this.segments, now),
            mode: isSpeakingAt(this.events, now) ? "speaking" : this.status
        };
    }
}
