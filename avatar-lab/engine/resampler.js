const ZERO_CROSSINGS = 12;
const PHASES = 128;
export class Resampler {
    step;
    half;
    kernels;
    input;
    pos;
    constructor(inRate, outRate){
        this.step = inRate / outRate;
        const cutoff = 0.9 * Math.min(inRate, outRate) / 2 / inRate;
        this.half = Math.ceil(ZERO_CROSSINGS / (2 * cutoff));
        this.kernels = Array.from({
            length: PHASES
        }, (_, p)=>{
            const frac = p / PHASES;
            return Float32Array.from({
                length: 2 * this.half
            }, (_, i)=>{
                const d = i - this.half + 1 - frac;
                const x = 2 * cutoff * d;
                const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
                const w = 0.42 + 0.5 * Math.cos(Math.PI * d / this.half) + 0.08 * Math.cos(2 * Math.PI * d / this.half);
                return 2 * cutoff * sinc * w;
            });
        });
        this.input = new Float32Array(this.half - 1);
        this.pos = this.half - 1;
    }
    push(samples) {
        const input = new Float32Array(this.input.length + samples.length);
        input.set(this.input);
        input.set(samples, this.input.length);
        const out = [];
        const { half } = this;
        for(;;){
            let base = Math.floor(this.pos);
            let phase = Math.round((this.pos - base) * PHASES);
            if (phase === PHASES) {
                base += 1;
                phase = 0;
            }
            if (base + half >= input.length) break;
            const kernel = this.kernels[phase];
            let sum = 0;
            for(let i = 0; i < kernel.length; i += 1)sum += kernel[i] * input[base - half + 1 + i];
            out.push(sum);
            this.pos += this.step;
        }
        const keep = Math.max(0, Math.floor(this.pos) - half + 1);
        this.input = input.slice(keep);
        this.pos -= keep;
        return Float32Array.from(out);
    }
}
