export type ThrashIntensity = 'chill' | 'thrash' | 'chaos';
export type ShoutWord =
  | 'volldepota'
  | 'guripa'
  | 'mangui'
  | 'eterno_hostil'
  | 'barrote_sucio'
  | 'chocho_bostezando'
  | 'camino_angosto'
  | 'puta_chupa'
  | 'puta_gorda'
  | 'no_me_acerco'
  | 'puta_guarra'
  | 'eres_zorron'
  | 'es_tu_hermana'
  | 'chocho_truchazo'
  | 'hazte_un_filete'
  | 'comer_richelier'
  | 'meter_doblada'
  | 'calipo'
  | 'calipos_rodillas'
  | 'rayas_sombra'
  | 'estoy_hinchado'
  | 'petar_bull'
  | 'con_armonia';

export type HfMaleVoiceId =
  | 'es_ES-davefx-medium'
  | 'es_ES-sharvard-medium'
  | 'es_MX-ald-medium';

export type TtsVoiceStyle =
  | 'normal'
  | 'grave'
  | 'aguda'
  | 'femenina_sensual'
  | HfMaleVoiceId;

export type PhraseMood = 'alegre' | 'triste' | 'enfadado' | 'marikonson';

export interface HfVoiceProgress {
  phase: 'downloading' | 'synthesizing' | 'ready';
  voiceId: HfMaleVoiceId;
  percent: number | null;
}

export function isHfMaleVoice(style: TtsVoiceStyle): style is HfMaleVoiceId {
  return (
    style === 'es_ES-davefx-medium' ||
    style === 'es_ES-sharvard-medium' ||
    style === 'es_MX-ald-medium'
  );
}

type BeatListener = (beatIndex: number, isDownbeat: boolean, isSnareHit: boolean) => void;

interface SpeechTimeline {
  targets: number[];
  charTimesMs: number[];
  totalMs: number;
  anchorChar: number;
  anchorPerfMs: number;
  active: boolean;
}

interface AudioLipSyncEnvelope {
  frames: number[];
  frameMs: number;
  startPerfMs: number;
  durationMs: number;
  active: boolean;
}

class ThrashSynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private speechGain: GainNode | null = null;
  private timerId: number | null = null;
  private isPlaying = false;
  private isMuted = false;
  private step = 0;
  private intensity: ThrashIntensity = 'thrash';
  private listeners = new Set<BeatListener>();
  private speechTimeline: SpeechTimeline | null = null;
  private audioEnvelope: AudioLipSyncEnvelope | null = null;
  private currentHfSources: AudioBufferSourceNode[] = [];
  private hfAudioCache = new Map<string, AudioBuffer>();
  private activeUtteranceId = 0;
  private hfPlaybackRate = 1;

  // 175 BPM -> 16th note ~ 85.7ms
  private readonly baseStepMs = 86;

  // Short random bursts or full-track playback from VA-MeatMAsacreV_281118_945512ab.mp3
  private readonly songUrl = '/assets/aistudio/VA-MeatMAsacreV_281118_945512ab.mp3';
  private readonly songOffsets = [5, 16, 28, 41, 66, 82, 97, 116, 129, 154, 176, 190, 210];
  private snippetAudio: HTMLAudioElement | null = null;
  private snippetStopTimer: number | null = null;
  private snippetFadeInterval: number | null = null;
  private snippetActive = false;
  private lastSegmentIndex = -1;
  private concertAudio: HTMLAudioElement | null = null;
  private concertFadeInterval: number | null = null;
  private concertActive = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.28;
      this.masterGain.connect(this.ctx.destination);

      this.speechGain = this.ctx.createGain();
      this.speechGain.gain.value = this.isMuted ? 0 : 1.0;
      this.speechGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public subscribe(listener: BeatListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.28, this.ctx.currentTime, 0.02);
    }
    if (this.speechGain && this.ctx) {
      this.speechGain.gain.setTargetAtTime(muted ? 0 : 1.0, this.ctx.currentTime, 0.02);
    }
    if (muted) {
      this.stopSongSnippet(true);
      if (this.concertAudio) {
        this.concertAudio.muted = true;
      }
      this.stopSpeech();
    } else if (this.concertAudio) {
      this.concertAudio.muted = false;
      if (this.concertActive && this.concertAudio.paused) {
        void this.concertAudio.play().catch(() => {
          // ignore autoplay restriction
        });
      }
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public setIntensity(intensity: ThrashIntensity): void {
    this.intensity = intensity;
  }

  public startMusic(intensity: ThrashIntensity = 'thrash'): void {
    this.intensity = intensity;
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.step = 0;

    const tick = () => {
      if (!this.isPlaying) return;
      this.triggerStep(this.step);
      this.step = (this.step + 1) % 32;
      const stepDuration = this.intensity === 'chaos' ? 76 : this.intensity === 'thrash' ? this.baseStepMs : 118;
      this.timerId = window.setTimeout(tick, stepDuration);
    };

    tick();
  }

  public stopMusic(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.stopSongSnippet(true);
    this.stopFullSong(true);
    this.stopSpeech();
  }

  private clearConcertFade(): void {
    if (this.concertFadeInterval !== null) {
      window.clearInterval(this.concertFadeInterval);
      this.concertFadeInterval = null;
    }
  }

  private ensureConcertAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.concertAudio) {
      const audio = new Audio(this.songUrl);
      audio.preload = 'auto';
      audio.loop = true;
      audio.volume = 0;
      this.concertAudio = audio;
    }
    return this.concertAudio;
  }

  public isFullSongPlaying(): boolean {
    return this.concertActive;
  }

  public startFullSong(targetVolume = 0.58, restartFromStart = true): void {
    if (typeof window === 'undefined') return;
    this.stopSongSnippet(true);
    const audio = this.ensureConcertAudio();
    if (!audio) return;

    this.clearConcertFade();
    this.concertActive = true;
    audio.muted = this.isMuted;

    if (restartFromStart && audio.currentTime > 0) {
      try {
        audio.currentTime = 0;
      } catch {
        // ignore seek edge case before metadata
      }
    }

    if (this.isMuted) {
      audio.volume = targetVolume;
      return;
    }

    audio.volume = Math.max(0.05, audio.volume);
    void audio.play().catch(() => {
      // autoplay might require click; retrying on next interaction handles it
    });

    const startVol = audio.volume;
    const steps = 10;
    let tick = 0;
    this.concertFadeInterval = window.setInterval(() => {
      if (!this.concertActive || this.isMuted) {
        this.clearConcertFade();
        return;
      }
      tick += 1;
      const ratio = tick / steps;
      audio.volume = Math.min(targetVolume, startVol + (targetVolume - startVol) * ratio);
      if (tick >= steps) {
        this.clearConcertFade();
      }
    }, 45);
  }

  public stopFullSong(immediate = false): void {
    this.clearConcertFade();
    this.concertActive = false;
    const audio = this.concertAudio;
    if (!audio) return;

    if (immediate || audio.paused) {
      audio.volume = 0;
      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {
        // ignore seek edge case
      }
      return;
    }

    const startVol = audio.volume;
    const steps = 10;
    let tick = 0;
    this.concertFadeInterval = window.setInterval(() => {
      tick += 1;
      const ratio = Math.max(0, 1 - tick / steps);
      audio.volume = Math.max(0, startVol * ratio);
      if (tick >= steps) {
        this.clearConcertFade();
        audio.pause();
        audio.volume = 0;
        try {
          audio.currentTime = 0;
        } catch {
          // ignore
        }
      }
    }, 40);
  }

  private clearSnippetTimers(): void {
    if (this.snippetStopTimer !== null) {
      window.clearTimeout(this.snippetStopTimer);
      this.snippetStopTimer = null;
    }
    if (this.snippetFadeInterval !== null) {
      window.clearInterval(this.snippetFadeInterval);
      this.snippetFadeInterval = null;
    }
  }

  private ensureSnippetAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.snippetAudio) {
      const audio = new Audio(this.songUrl);
      audio.preload = 'auto';
      audio.volume = 0;
      this.snippetAudio = audio;
    }
    return this.snippetAudio;
  }

  public isSnippetPlaying(): boolean {
    return this.snippetActive;
  }

  public stopSongSnippet(immediate = false): void {
    this.clearSnippetTimers();
    const audio = this.snippetAudio;
    if (!audio) {
      this.snippetActive = false;
      return;
    }

    if (immediate || audio.paused) {
      audio.volume = 0;
      audio.pause();
      this.snippetActive = false;
      return;
    }

    const startVol = audio.volume;
    const steps = 10;
    let tick = 0;
    this.snippetFadeInterval = window.setInterval(() => {
      tick += 1;
      const ratio = Math.max(0, 1 - tick / steps);
      audio.volume = Math.max(0, startVol * ratio);
      if (tick >= steps) {
        if (this.snippetFadeInterval !== null) {
          window.clearInterval(this.snippetFadeInterval);
          this.snippetFadeInterval = null;
        }
        audio.pause();
        audio.volume = 0;
        this.snippetActive = false;
      }
    }, 32);
  }

  public playRandomSongSnippet(durationMs?: number): void {
    if (typeof window === 'undefined' || this.isMuted || this.concertActive) return;
    const audio = this.ensureSnippetAudio();
    if (!audio) return;

    this.clearSnippetTimers();

    let nextIdx = Math.floor(Math.random() * this.songOffsets.length);
    if (this.songOffsets.length > 1 && nextIdx === this.lastSegmentIndex) {
      nextIdx = (nextIdx + 1 + Math.floor(Math.random() * (this.songOffsets.length - 1))) % this.songOffsets.length;
    }
    this.lastSegmentIndex = nextIdx;
    const startSec = this.songOffsets[nextIdx];
    const totalMs = durationMs ?? 2600 + Math.floor(Math.random() * 1400);

    const seekAndPlay = () => {
      try {
        audio.currentTime = startSec;
      } catch {
        // ignore seek timing edge cases
      }
      audio.volume = 0.02;
      this.snippetActive = true;

      void audio.play().catch(() => {
        this.snippetActive = false;
      });

      const targetVol = 0.42;
      let fadeStep = 0;
      const fadeInSteps = 8;
      this.snippetFadeInterval = window.setInterval(() => {
        if (this.isMuted) {
          this.stopSongSnippet(true);
          return;
        }
        fadeStep += 1;
        audio.volume = Math.min(targetVol, (targetVol * fadeStep) / fadeInSteps);
        if (fadeStep >= fadeInSteps && this.snippetFadeInterval !== null) {
          window.clearInterval(this.snippetFadeInterval);
          this.snippetFadeInterval = null;
        }
      }, 28);

      this.snippetStopTimer = window.setTimeout(() => {
        this.stopSongSnippet(false);
      }, Math.max(1200, totalMs - 340));
    };

    if (audio.readyState >= 1) {
      seekAndPlay();
    } else {
      audio.addEventListener('loadedmetadata', seekAndPlay, { once: true });
      audio.load();
    }
  }

  private triggerStep(step: number): void {
    const isDownbeat = step % 4 === 0;
    const isSnareHit = step % 8 === 4 || (this.intensity === 'chaos' && step % 8 === 6);

    // Silent beat clock driving camera cuts, visual pulses, and dynamic subtitles
    for (const cb of this.listeners) {
      cb(step, isDownbeat, isSnareHit);
    }
  }

  private playDistortedGuitar(freq: number, duration: number, gainAmount: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.exponentialRampToValueAtTime(gainAmount * 0.65, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playSnare(now: number, level: number): void {
    if (!this.ctx || !this.masterGain) return;
    const bufferSize = this.ctx.sampleRate * 0.1;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(900, now);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(level, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    noise.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);
    noise.start(now);
  }

  // Sound Effects
  public playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
    env.gain.setValueAtTime(0.08, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playBadChord(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isMuted) return;
    [110, 149, 211].forEach((f) => this.playDistortedGuitar(f, 0.22, 0.1));
  }

  public playVinylSmash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isMuted) return;
    const now = ctx.currentTime;
    this.playSnare(now, 0.38);
    this.playDistortedGuitar(92.5, 0.24, 0.14);
  }

  private startSpeechTimeline(rawText: string, rate = 1.05): number {
    const clean = rawText.trim();
    if (!clean) {
      this.speechTimeline = null;
      return 0;
    }

    const targets: number[] = [];
    const charTimesMs: number[] = [];
    const safeRate = Math.max(0.6, Math.min(1.8, rate));
    const msPerWeight = 70 / safeRate;
    let cursorMs = 0;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i].toLowerCase();
      let target = 0.28;
      let weight = 0.82;

      if ('aáä'.includes(ch)) {
        target = 0.94;
        weight = 1.18;
      } else if ('oóö'.includes(ch)) {
        target = 0.86;
        weight = 1.12;
      } else if ('eéë'.includes(ch)) {
        target = 0.74;
        weight = 1.05;
      } else if ('iíïy'.includes(ch)) {
        target = 0.52;
        weight = 0.96;
      } else if ('uúü'.includes(ch)) {
        target = 0.46;
        weight = 0.96;
      } else if ('mpb'.includes(ch)) {
        target = 0.04;
        weight = 0.74;
      } else if ('fv'.includes(ch)) {
        target = 0.14;
        weight = 0.74;
      } else if (',;:'.includes(ch)) {
        target = 0.04;
        weight = 2.3;
      } else if ('.!?…'.includes(ch)) {
        target = 0.03;
        weight = 2.9;
      } else if (ch === ' ') {
        target = 0.1;
        weight = 0.82;
      } else if ('¡¿"\'()'.includes(ch)) {
        target = 0.08;
        weight = 0.35;
      }

      targets.push(target);
      charTimesMs.push(cursorMs);
      cursorMs += weight * msPerWeight;
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.speechTimeline = {
      targets,
      charTimesMs,
      totalMs: Math.max(600, cursorMs),
      anchorChar: 0,
      anchorPerfMs: now,
      active: true,
    };

    return this.speechTimeline.totalMs;
  }

  public clearSpeechTimeline(): void {
    this.speechTimeline = null;
    this.audioEnvelope = null;
  }

  private buildAudioEnvelope(buffer: AudioBuffer): AudioLipSyncEnvelope {
    const channel = buffer.getChannelData(0);
    const frameMs = 25;
    const samplesPerFrame = Math.max(1, Math.floor((buffer.sampleRate * frameMs) / 1000));
    const frameCount = Math.max(1, Math.ceil(channel.length / samplesPerFrame));
    const rawRms: number[] = new Array(frameCount);
    let peak = 0.001;

    for (let f = 0; f < frameCount; f++) {
      const start = f * samplesPerFrame;
      const end = Math.min(channel.length, start + samplesPerFrame);
      let sumSq = 0;
      for (let i = start; i < end; i++) {
        const s = channel[i];
        sumSq += s * s;
      }
      const rms = Math.sqrt(sumSq / Math.max(1, end - start));
      rawRms[f] = rms;
      if (rms > peak) peak = rms;
    }

    const frames = rawRms.map((rms) => {
      const norm = rms / peak;
      if (norm < 0.04) return 0;
      return Math.max(0, Math.min(1, Math.pow(norm, 0.72) * 1.15));
    });

    return {
      frames,
      frameMs,
      startPerfMs: typeof performance !== 'undefined' ? performance.now() : Date.now(),
      durationMs: Math.round(buffer.duration * 1000),
      active: true,
    };
  }

  private stopActiveHfSource(): void {
    for (const src of this.currentHfSources) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // ignore if already stopped
      }
    }
    this.currentHfSources = [];
    this.audioEnvelope = null;
  }

  public getSpeechMouthOpen(nowMs?: number): number {
    const now = nowMs ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());

    // Priority 1: Real synthesized audio waveform envelope (Hugging Face Piper neural voices)
    const env = this.audioEnvelope;
    if (env && env.active && env.frames.length > 0) {
      const elapsed = Math.max(0, (now - env.startPerfMs) * this.hfPlaybackRate);
      if (elapsed >= env.durationMs) return 0;
      const floatIdx = elapsed / env.frameMs;
      const idx = Math.min(env.frames.length - 1, Math.floor(floatIdx));
      const nextIdx = Math.min(env.frames.length - 1, idx + 1);
      const frac = floatIdx - idx;
      return env.frames[idx] + (env.frames[nextIdx] - env.frames[idx]) * frac;
    }

    // Priority 2: Spanish grapheme/syllable timeline + SpeechSynthesis boundary anchor
    const tl = this.speechTimeline;
    if (!tl || !tl.active || tl.targets.length === 0) return 0;

    const anchorMs = tl.charTimesMs[tl.anchorChar] ?? 0;
    const elapsedSinceAnchor = Math.max(0, now - tl.anchorPerfMs);
    const virtualMs = anchorMs + elapsedSinceAnchor;

    if (virtualMs >= tl.totalMs) {
      const tailElapsed = virtualMs - tl.totalMs;
      if (tailElapsed > 2500) return 0;
      const fade = Math.max(0, 1 - tailElapsed / 2500);
      return Math.max(0, (0.2 + 0.35 * Math.abs(Math.sin(now * 0.022))) * fade);
    }

    let idx = tl.anchorChar;
    while (idx + 1 < tl.charTimesMs.length && tl.charTimesMs[idx + 1] <= virtualMs) {
      idx++;
    }
    while (idx > 0 && tl.charTimesMs[idx] > virtualMs) {
      idx--;
    }

    const startT = tl.charTimesMs[idx];
    const endT = idx + 1 < tl.charTimesMs.length ? tl.charTimesMs[idx + 1] : tl.totalMs;
    const span = Math.max(1, endT - startT);
    const frac = Math.max(0, Math.min(1, (virtualMs - startT) / span));

    const currentTarget = tl.targets[idx];
    const nextTarget = idx + 1 < tl.targets.length ? tl.targets[idx + 1] : 0.08;
    const baseOpen = currentTarget + (nextTarget - currentTarget) * frac;
    const microRipple = baseOpen > 0.2 ? Math.sin(now * 0.032) * 0.07 : 0;

    return Math.max(0, Math.min(1, baseOpen + microRipple));
  }

  public stopSpeech(): void {
    this.activeUtteranceId += 1;
    this.speechTimeline = null;
    this.stopActiveHfSource();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore speech synthesis restrictions
    }
  }

  private pickSpanishVoice(
    voices: SpeechSynthesisVoice[],
    voiceStyle: TtsVoiceStyle = 'normal'
  ): SpeechSynthesisVoice | undefined {
    const esVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('es'));
    if (esVoices.length === 0) return undefined;

    if (voiceStyle === 'femenina_sensual') {
      const femaleRegex =
        /helena|laura|monica|mónica|lucia|lucía|paulina|carmen|conchita|elena|paloma|marisol|rosa|maria|maría|sabina|angelica|angélica|female|mujer|mia|mía|elvira|abril|dalia|estrella|lola|triana|vera/i;
      const esSpainFemale = esVoices.find(
        (v) => v.lang.toLowerCase() === 'es-es' && femaleRegex.test(v.name)
      );
      if (esSpainFemale) return esSpainFemale;
      const anyEsFemale = esVoices.find((v) => femaleRegex.test(v.name));
      if (anyEsFemale) return anyEsFemale;
    }

    return esVoices.find((v) => v.lang.toLowerCase() === 'es-es') ?? esVoices[0];
  }

  private playSensualBreathAccent(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isMuted) return;
    const now = ctx.currentTime;
    const dur = 0.55;
    const bufLen = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.8, now);
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.linearRampToValueAtTime(650, now + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.075, now + 0.14);
    env.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);
    src.start(now);
  }

  private speakSpanish(
    text: string,
    pitch = 1.0,
    rate = 1.15,
    volume = 0.95,
    onEnd?: () => void,
    voiceStyle: TtsVoiceStyle = 'normal'
  ): void {
    const utteranceId = ++this.activeUtteranceId;
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || this.isMuted) {
      this.speechTimeline = null;
      onEnd?.();
      return;
    }
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voices = synth.getVoices();
      const esVoice = this.pickSpanishVoice(voices, voiceStyle);
      if (esVoice) utter.voice = esVoice;
      utter.lang = esVoice?.lang || 'es-ES';
      utter.pitch = pitch;
      utter.rate = rate;
      utter.volume = volume;

      utter.onboundary = (event) => {
        if (utteranceId !== this.activeUtteranceId) return;
        if (this.speechTimeline && this.speechTimeline.active && typeof event.charIndex === 'number') {
          const clampedIdx = Math.max(
            0,
            Math.min(this.speechTimeline.targets.length - 1, event.charIndex)
          );
          this.speechTimeline.anchorChar = clampedIdx;
          this.speechTimeline.anchorPerfMs =
            typeof performance !== 'undefined' ? performance.now() : Date.now();
        }
      };

      const handleDone = () => {
        if (utteranceId !== this.activeUtteranceId) return;
        this.speechTimeline = null;
        onEnd?.();
      };

      utter.onend = handleDone;
      utter.onerror = handleDone;
      synth.speak(utter);
    } catch {
      this.speechTimeline = null;
      onEnd?.();
    }
  }

  public async getCachedHfVoices(): Promise<HfMaleVoiceId[]> {
    try {
      const vits = await import('@diffusionstudio/vits-web');
      const stored = await vits.stored();
      return stored.filter((id): id is HfMaleVoiceId =>
        id === 'es_ES-davefx-medium' ||
        id === 'es_ES-sharvard-medium' ||
        id === 'es_MX-ald-medium'
      );
    } catch {
      return [];
    }
  }

  private playDecodedHfBuffer(
    buffer: AudioBuffer,
    utteranceId: number,
    onAudioStart?: (durationMs: number) => void,
    onEnd?: () => void,
    playbackRate = 1,
    detuneCents = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.speechGain || this.isMuted || utteranceId !== this.activeUtteranceId) {
      onEnd?.();
      return;
    }

    this.stopActiveHfSource();
    this.speechTimeline = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    const safeRate = Math.max(0.7, Math.min(1.4, playbackRate));
    this.hfPlaybackRate = safeRate;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = safeRate;
    if (detuneCents !== 0 && 'detune' in source) {
      source.detune.value = detuneCents;
    }
    source.connect(this.speechGain);
    this.currentHfSources = [source];

    const envelope = this.buildAudioEnvelope(buffer);
    this.audioEnvelope = envelope;

    source.onended = () => {
      this.currentHfSources = this.currentHfSources.filter((s) => s !== source);
      if (utteranceId !== this.activeUtteranceId) return;
      this.audioEnvelope = null;
      this.hfPlaybackRate = 1;
      onEnd?.();
    };

    onAudioStart?.(Math.round(envelope.durationMs / safeRate));
    source.start(ctx.currentTime);
  }

  private playUnisonHfBuffers(
    layers: Array<{
      buffer: AudioBuffer;
      playbackRate: number;
      detuneCents: number;
      pan: number;
      delaySec: number;
    }>,
    utteranceId: number,
    onAudioStart?: (durationMs: number) => void,
    onEnd?: () => void
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.speechGain || this.isMuted || utteranceId !== this.activeUtteranceId || layers.length === 0) {
      onEnd?.();
      return;
    }

    this.stopActiveHfSource();
    this.speechTimeline = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    const baseEnv = this.buildAudioEnvelope(layers[0].buffer);
    this.audioEnvelope = baseEnv;
    this.hfPlaybackRate = layers[0].playbackRate;

    let maxDurMs = 0;
    let remaining = layers.length;
    const sources: AudioBufferSourceNode[] = [];

    for (const layer of layers) {
      const safeRate = Math.max(0.7, Math.min(1.4, layer.playbackRate));
      const src = ctx.createBufferSource();
      src.buffer = layer.buffer;
      src.playbackRate.value = safeRate;
      if (layer.detuneCents !== 0 && 'detune' in src) {
        src.detune.value = layer.detuneCents;
      }

      const layerGain = ctx.createGain();
      layerGain.gain.value = 0.72;

      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, layer.pan));
        src.connect(layerGain);
        layerGain.connect(panner);
        panner.connect(this.speechGain);
      } else {
        src.connect(layerGain);
        layerGain.connect(this.speechGain);
      }

      const durMs = Math.round(((layer.buffer.duration / safeRate) + layer.delaySec) * 1000);
      if (durMs > maxDurMs) maxDurMs = durMs;

      src.onended = () => {
        remaining -= 1;
        this.currentHfSources = this.currentHfSources.filter((s) => s !== src);
        if (utteranceId !== this.activeUtteranceId) return;
        if (remaining <= 0) {
          this.audioEnvelope = null;
          this.hfPlaybackRate = 1;
          onEnd?.();
        }
      };

      sources.push(src);
      src.start(ctx.currentTime + layer.delaySec);
    }

    this.currentHfSources = sources;
    onAudioStart?.(Math.max(900, maxDurMs));
  }

  private async speakWithHuggingFaceVoice(
    text: string,
    voiceId: HfMaleVoiceId,
    utteranceId: number,
    fallbackPitch: number,
    fallbackRate: number,
    options?: {
      playbackRate?: number;
      detuneCents?: number;
      onAudioStart?: (durationMs: number) => void;
      onLoadingProgress?: (progress: HfVoiceProgress) => void;
      onEnd?: () => void;
    }
  ): Promise<void> {
    const cacheKey = `${voiceId}::${text}`;
    const cachedBuffer = this.hfAudioCache.get(cacheKey);
    if (cachedBuffer) {
      options?.onLoadingProgress?.({ phase: 'ready', voiceId, percent: 100 });
      this.playDecodedHfBuffer(
        cachedBuffer,
        utteranceId,
        options?.onAudioStart,
        options?.onEnd,
        options?.playbackRate ?? 1,
        options?.detuneCents ?? 0
      );
      return;
    }

    try {
      options?.onLoadingProgress?.({ phase: 'downloading', voiceId, percent: 0 });
      const vits = await import('@diffusionstudio/vits-web');
      if (utteranceId !== this.activeUtteranceId || this.isMuted) return;

      const wavBlob = await vits.predict({ text, voiceId }, (progress) => {
        if (utteranceId !== this.activeUtteranceId) return;
        const pct =
          progress.total > 0
            ? Math.min(100, Math.round((progress.loaded * 100) / progress.total))
            : null;
        options?.onLoadingProgress?.({
          phase: pct !== null && pct >= 100 ? 'synthesizing' : 'downloading',
          voiceId,
          percent: pct,
        });
      });

      if (utteranceId !== this.activeUtteranceId || this.isMuted) return;

      options?.onLoadingProgress?.({ phase: 'synthesizing', voiceId, percent: 100 });
      const ctx = this.ensureContext();
      if (!ctx) {
        throw new Error('AudioContext unavailable');
      }
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const arrayBuf = await wavBlob.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(arrayBuf);
      if (utteranceId !== this.activeUtteranceId || this.isMuted) return;

      if (this.hfAudioCache.size >= 30) {
        const oldestKey = this.hfAudioCache.keys().next().value;
        if (oldestKey !== undefined) {
          this.hfAudioCache.delete(oldestKey);
        }
      }
      this.hfAudioCache.set(cacheKey, audioBuf);

      options?.onLoadingProgress?.({ phase: 'ready', voiceId, percent: 100 });
      this.playDecodedHfBuffer(
        audioBuf,
        utteranceId,
        options?.onAudioStart,
        options?.onEnd,
        options?.playbackRate ?? 1,
        options?.detuneCents ?? 0
      );
    } catch {
      if (utteranceId !== this.activeUtteranceId || this.isMuted) {
        options?.onEnd?.();
        return;
      }
      options?.onLoadingProgress?.({ phase: 'ready', voiceId, percent: 100 });
      const timelineMs = this.startSpeechTimeline(text, fallbackRate);
      options?.onAudioStart?.(Math.min(24000, Math.max(1000, Math.round(timelineMs))));
      this.speakSpanish(text, fallbackPitch, fallbackRate, 1.0, options?.onEnd, 'normal');
    }
  }

  public speakCustomText(
    rawText: string,
    options?: {
      pitch?: number;
      rate?: number;
      playbackRate?: number;
      detuneCents?: number;
      voiceStyle?: TtsVoiceStyle;
      onAudioStart?: (durationMs: number) => void;
      onLoadingProgress?: (progress: HfVoiceProgress) => void;
      onEnd?: () => void;
    }
  ): number {
    const trimmed = rawText.trim();
    if (!trimmed || this.isMuted) {
      this.speechTimeline = null;
      this.stopActiveHfSource();
      options?.onEnd?.();
      return 0;
    }

    this.stopSongSnippet(true);
    this.stopActiveHfSource();
    this.ensureContext();

    const style = options?.voiceStyle ?? 'normal';
    const pitch = options?.pitch ?? (style === 'femenina_sensual' ? 1.18 : 0.96);
    const rate = options?.rate ?? (style === 'femenina_sensual' ? 0.84 : 1.06);

    if (isHfMaleVoice(style)) {
      const utteranceId = ++this.activeUtteranceId;
      this.speechTimeline = null;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      void this.speakWithHuggingFaceVoice(trimmed, style, utteranceId, pitch, rate, {
        playbackRate: options?.playbackRate,
        detuneCents: options?.detuneCents,
        onAudioStart: options?.onAudioStart,
        onLoadingProgress: options?.onLoadingProgress,
        onEnd: options?.onEnd,
      });
      return -1; // async start signaled via onAudioStart
    }

    if (style === 'femenina_sensual') {
      this.playSensualBreathAccent();
    }

    const timelineMs = this.startSpeechTimeline(trimmed, rate);
    const estMs = Math.min(24000, Math.max(1000, Math.round(timelineMs)));
    options?.onAudioStart?.(estMs);
    this.speakSpanish(trimmed, pitch, rate, 1.0, options?.onEnd, style);

    return estMs;
  }

  private scheduleChorusSyllableTracks(text: string, rate: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.speechGain || this.isMuted) return;

    const vowels = [
      { f1: 740, f2: 1240 }, // a
      { f1: 520, f2: 1650 }, // e
      { f1: 340, f2: 2050 }, // i
      { f1: 500, f2: 900 },  // o
      { f1: 350, f2: 820 },  // u
    ];

    const words = text.split(/\s+/).filter(Boolean);
    const now = ctx.currentTime;
    const baseBeat = 0.16 / Math.max(0.7, Math.min(1.4, rate));

    // Two distinct accompanying male chorus voices (Iker deep bass + Oihan sharp mid)
    const accompaniments = [
      { basePitch: 108, delay: 0.015 }, // Iker default deep timbre
      { basePitch: 162, delay: 0.032 }, // Oihan default higher timbre
    ];

    let cursor = 0;
    words.forEach((word, wIdx) => {
      const sylCount = Math.max(1, Math.min(4, Math.ceil(word.length / 3)));
      for (let s = 0; s < sylCount; s++) {
        const v = vowels[(wIdx + s) % vowels.length];
        const dur = Math.min(0.18, baseBeat * 0.92);
        accompaniments.forEach((acc, aIdx) => {
          const pitchSlide = acc.basePitch * (1 + (aIdx === 0 ? -0.05 : 0.06) * ((s % 2) === 0 ? 1 : -1));
          this.triggerFormantBurst(
            now + cursor + acc.delay,
            dur,
            pitchSlide,
            pitchSlide * 0.94,
            v.f1,
            v.f2,
            0.14
          );
        });
        cursor += baseBeat;
      }
      cursor += baseBeat * 0.35;
    });
  }

  public speakUnisonText(
    rawText: string,
    options?: {
      voiceStyle?: TtsVoiceStyle;
      playbackRate?: number;
      detuneCents?: number;
      moodPitchDelta?: number;
      moodRateMult?: number;
      onAudioStart?: (durationMs: number) => void;
      onLoadingProgress?: (progress: HfVoiceProgress) => void;
      onEnd?: () => void;
    }
  ): number {
    const trimmed = rawText.trim();
    if (!trimmed || this.isMuted) {
      this.speechTimeline = null;
      this.stopActiveHfSource();
      options?.onEnd?.();
      return 0;
    }

    this.stopSongSnippet(true);
    this.stopActiveHfSource();
    this.ensureContext();

    const style = options?.voiceStyle ?? 'normal';
    const moodPitch = options?.moodPitchDelta ?? 0;
    const moodRate = options?.moodRateMult ?? 1;
    const baseDetune = options?.detuneCents ?? 0;
    const baseHfRate = options?.playbackRate ?? 1;

    if (isHfMaleVoice(style)) {
      const utteranceId = ++this.activeUtteranceId;
      this.speechTimeline = null;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }

      void (async () => {
        try {
          const vits = await import('@diffusionstudio/vits-web');
          if (utteranceId !== this.activeUtteranceId || this.isMuted) return;

          const cachedIds = await this.getCachedHfVoices();
          const defaultThree: HfMaleVoiceId[] = [
            'es_ES-davefx-medium', // Iker
            'es_ES-sharvard-medium', // Oihan
            'es_MX-ald-medium', // Ibon
          ];
          const allThreeCached = defaultThree.every((id) => cachedIds.includes(id));

          const fetchBuffer = async (voiceId: HfMaleVoiceId): Promise<AudioBuffer> => {
            const cacheKey = `${voiceId}::${trimmed}`;
            const hit = this.hfAudioCache.get(cacheKey);
            if (hit) return hit;

            options?.onLoadingProgress?.({ phase: 'downloading', voiceId, percent: 0 });
            const wavBlob = await vits.predict({ text: trimmed, voiceId }, (progress) => {
              if (utteranceId !== this.activeUtteranceId) return;
              const pct =
                progress.total > 0
                  ? Math.min(100, Math.round((progress.loaded * 100) / progress.total))
                  : null;
              options?.onLoadingProgress?.({
                phase: pct !== null && pct >= 100 ? 'synthesizing' : 'downloading',
                voiceId,
                percent: pct,
              });
            });
            const ctx = this.ensureContext();
            if (!ctx) throw new Error('AudioContext unavailable');
            if (ctx.state === 'suspended') await ctx.resume();
            const arr = await wavBlob.arrayBuffer();
            const buf = await ctx.decodeAudioData(arr);
            this.hfAudioCache.set(cacheKey, buf);
            return buf;
          };

          if (allThreeCached) {
            const [ikerBuf, oihanBuf, boniBuf] = await Promise.all(
              defaultThree.map((id) => fetchBuffer(id))
            );
            if (utteranceId !== this.activeUtteranceId || this.isMuted) return;
            options?.onLoadingProgress?.({ phase: 'ready', voiceId: style, percent: 100 });
            this.playUnisonHfBuffers(
              [
                { buffer: boniBuf, playbackRate: baseHfRate * 1.03, detuneCents: baseDetune + 40, pan: 0, delaySec: 0 },
                { buffer: ikerBuf, playbackRate: baseHfRate * 0.98, detuneCents: baseDetune - 90, pan: -0.6, delaySec: 0.018 },
                { buffer: oihanBuf, playbackRate: baseHfRate * 1.05, detuneCents: baseDetune + 110, pan: 0.6, delaySec: 0.032 },
              ],
              utteranceId,
              options?.onAudioStart,
              options?.onEnd
            );
            return;
          }

          // Synthesize selected HF voice and layer all 3 default vocal characters in stereo unison
          const primaryBuf = await fetchBuffer(style);
          if (utteranceId !== this.activeUtteranceId || this.isMuted) return;
          options?.onLoadingProgress?.({ phase: 'ready', voiceId: style, percent: 100 });
          this.playUnisonHfBuffers(
            [
              { buffer: primaryBuf, playbackRate: baseHfRate, detuneCents: baseDetune, pan: 0, delaySec: 0 },
              { buffer: primaryBuf, playbackRate: baseHfRate * 0.96, detuneCents: baseDetune - 170, pan: -0.6, delaySec: 0.02 },
              { buffer: primaryBuf, playbackRate: baseHfRate * 1.05, detuneCents: baseDetune + 150, pan: 0.6, delaySec: 0.036 },
            ],
            utteranceId,
            options?.onAudioStart,
            options?.onEnd
          );
        } catch {
          if (utteranceId !== this.activeUtteranceId || this.isMuted) {
            options?.onEnd?.();
            return;
          }
          options?.onLoadingProgress?.({ phase: 'ready', voiceId: style, percent: 100 });
          const fallbackRate = Math.max(0.7, Math.min(1.4, 1.04 * moodRate));
          const fallbackPitch = Math.max(0.6, Math.min(1.5, 0.96 + moodPitch));
          const tlMs = this.startSpeechTimeline(trimmed, fallbackRate);
          options?.onAudioStart?.(Math.min(24000, Math.max(1000, Math.round(tlMs))));
          this.scheduleChorusSyllableTracks(trimmed, fallbackRate);
          this.speakSpanish(trimmed, fallbackPitch, fallbackRate, 1.0, options?.onEnd, 'normal');
        }
      })();
      return -1;
    }

    // Instant 3-voice unison: primary default voice (Ibon) + Iker & Oihan stereo formant chorus
    const rate = Math.max(0.7, Math.min(1.4, (style === 'femenina_sensual' ? 0.86 : 1.05) * moodRate));
    const basePitch =
      style === 'grave'
        ? 0.82
        : style === 'aguda'
        ? 1.18
        : style === 'femenina_sensual'
        ? 1.16
        : 0.96;
    const pitch = Math.max(0.58, Math.min(1.6, basePitch + moodPitch));

    const timelineMs = this.startSpeechTimeline(trimmed, rate);
    const estMs = Math.min(24000, Math.max(1000, Math.round(timelineMs)));
    options?.onAudioStart?.(estMs);
    this.scheduleChorusSyllableTracks(trimmed, rate);
    this.speakSpanish(trimmed, pitch, rate, 1.0, options?.onEnd, style);

    return estMs;
  }

  private triggerFormantBurst(
    startTime: number,
    duration: number,
    basePitch: number,
    endPitch: number,
    f1: number,
    f2: number,
    gainLevel: number
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(basePitch, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(55, endPitch), startTime + duration);

    const filter1 = this.ctx.createBiquadFilter();
    filter1.type = 'bandpass';
    filter1.frequency.setValueAtTime(f1, startTime);
    filter1.Q.setValueAtTime(4.5, startTime);

    const filter2 = this.ctx.createBiquadFilter();
    filter2.type = 'bandpass';
    filter2.frequency.setValueAtTime(f2, startTime);
    filter2.Q.setValueAtTime(5.5, startTime);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, startTime);
    env.gain.exponentialRampToValueAtTime(gainLevel, startTime + 0.025);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(filter1);
    osc.connect(filter2);
    filter1.connect(env);
    filter2.connect(env);
    env.connect(this.masterGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);

    // Subtle breath aspiration ("H" before "HA")
    const bufLen = Math.max(1, Math.floor(this.ctx.sampleRate * 0.04));
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.4));
    }
    const breath = this.ctx.createBufferSource();
    breath.buffer = buf;
    const bFilter = this.ctx.createBiquadFilter();
    bFilter.type = 'bandpass';
    bFilter.frequency.setValueAtTime(1400, startTime);
    const bEnv = this.ctx.createGain();
    bEnv.gain.setValueAtTime(gainLevel * 0.35, startTime);
    bEnv.gain.exponentialRampToValueAtTime(0.001, startTime + 0.04);
    breath.connect(bFilter);
    bFilter.connect(bEnv);
    bEnv.connect(this.masterGain);
    breath.start(startTime);
  }

  public playPuffLaugh(): void {
    this.stopSongSnippet(true);
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isMuted) return;
    const now = ctx.currentTime;

    // 3 overlapping male voices laughing "JA-JA-JA-JA!"
    const voices = [
      { pitch: 132, delay: 0.0, f1: 720, f2: 1240 },
      { pitch: 162, delay: 0.05, f1: 780, f2: 1320 },
      { pitch: 194, delay: 0.09, f1: 830, f2: 1410 },
    ];

    voices.forEach((v) => {
      [0, 0.16, 0.32, 0.49, 0.68].forEach((beat, idx) => {
        const t = now + v.delay + beat;
        const p = v.pitch * (1 - idx * 0.045);
        this.triggerFormantBurst(t, 0.13, p * 1.12, p * 0.84, v.f1, v.f2, 0.28);
      });
    });

    this.speakSpanish('¡Ja, ja, ja, ja, ja!', 1.05, 1.25, 0.85);
  }

  public playSniff(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isMuted) return;
    const now = ctx.currentTime;

    [0, 0.24].forEach((offset, idx) => {
      const t = now + offset;
      const dur = idx === 0 ? 0.16 : 0.22;
      const bufLen = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(6.0, t);
      filter.frequency.setValueAtTime(1100, t);
      filter.frequency.exponentialRampToValueAtTime(2400, t + dur * 0.7);
      filter.frequency.exponentialRampToValueAtTime(1400, t + dur);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, t);
      env.gain.exponentialRampToValueAtTime(0.42, t + 0.03);
      env.gain.exponentialRampToValueAtTime(0.001, t + dur);

      src.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain!);
      src.start(t);
    });
  }

  public playBandShout(
    shout: ShoutWord = 'volldepota',
    options?: {
      pitch?: number;
      rate?: number;
      voiceStyle?: TtsVoiceStyle;
      onAudioStart?: (durationMs: number) => void;
      onLoadingProgress?: (progress: HfVoiceProgress) => void;
      onEnd?: () => void;
    }
  ): number {
    this.stopSongSnippet(true);
    this.stopActiveHfSource();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isMuted) {
      options?.onEnd?.();
      return 0;
    }
    const now = ctx.currentTime;

    const shoutPresets: Record<
      ShoutWord,
      {
        spoken: string;
        pitch: number;
        rate: number;
        syllables: Array<{ t: number; dur: number; f1: number; f2: number }>;
      }
    > = {
      volldepota: {
        spoken: '¡VolldepotA!',
        pitch: 0.88,
        rate: 1.05,
        syllables: [
          { t: 0.0, dur: 0.18, f1: 520, f2: 920 },
          { t: 0.17, dur: 0.14, f1: 560, f2: 1650 },
          { t: 0.31, dur: 0.16, f1: 500, f2: 880 },
          { t: 0.47, dur: 0.48, f1: 780, f2: 1260 },
        ],
      },
      guripa: {
        spoken: '¡Guripa!',
        pitch: 0.94,
        rate: 1.12,
        syllables: [
          { t: 0.0, dur: 0.16, f1: 360, f2: 820 },
          { t: 0.15, dur: 0.15, f1: 310, f2: 2050 },
          { t: 0.29, dur: 0.44, f1: 760, f2: 1260 },
        ],
      },
      mangui: {
        spoken: '¡Mangui!',
        pitch: 0.92,
        rate: 1.12,
        syllables: [
          { t: 0.0, dur: 0.2, f1: 740, f2: 1220 },
          { t: 0.19, dur: 0.44, f1: 320, f2: 2120 },
        ],
      },
      eterno_hostil: {
        spoken: '¡Eres un eterno hostil!',
        pitch: 0.9,
        rate: 1.08,
        syllables: [
          { t: 0.0, dur: 0.14, f1: 520, f2: 1680 },
          { t: 0.13, dur: 0.14, f1: 540, f2: 1620 },
          { t: 0.28, dur: 0.12, f1: 350, f2: 840 },
          { t: 0.41, dur: 0.13, f1: 520, f2: 1680 },
          { t: 0.54, dur: 0.16, f1: 550, f2: 1640 },
          { t: 0.7, dur: 0.14, f1: 500, f2: 880 },
          { t: 0.86, dur: 0.16, f1: 510, f2: 900 },
          { t: 1.02, dur: 0.44, f1: 330, f2: 2100 },
        ],
      },
      barrote_sucio: {
        spoken: '¡Este barrote está muy sucio!',
        pitch: 0.9,
        rate: 1.12,
        syllables: [
          { t: 0.0, dur: 0.13, f1: 520, f2: 1650 },
          { t: 0.12, dur: 0.12, f1: 540, f2: 1600 },
          { t: 0.25, dur: 0.14, f1: 740, f2: 1240 },
          { t: 0.39, dur: 0.14, f1: 500, f2: 880 },
          { t: 0.53, dur: 0.12, f1: 540, f2: 1620 },
          { t: 0.66, dur: 0.12, f1: 520, f2: 1640 },
          { t: 0.78, dur: 0.14, f1: 760, f2: 1260 },
          { t: 0.93, dur: 0.14, f1: 360, f2: 840 },
          { t: 1.08, dur: 0.15, f1: 360, f2: 820 },
          { t: 1.23, dur: 0.38, f1: 480, f2: 920 },
        ],
      },
      chocho_bostezando: {
        spoken: '¡Te voy a dejar el chocho bostezando!',
        pitch: 0.9,
        rate: 1.12,
        syllables: [
          { t: 0.0, dur: 0.11, f1: 540, f2: 1620 },
          { t: 0.11, dur: 0.13, f1: 510, f2: 900 },
          { t: 0.25, dur: 0.1, f1: 760, f2: 1240 },
          { t: 0.36, dur: 0.12, f1: 530, f2: 1600 },
          { t: 0.48, dur: 0.14, f1: 760, f2: 1260 },
          { t: 0.63, dur: 0.11, f1: 520, f2: 1640 },
          { t: 0.75, dur: 0.14, f1: 500, f2: 880 },
          { t: 0.89, dur: 0.14, f1: 500, f2: 880 },
          { t: 1.04, dur: 0.13, f1: 510, f2: 900 },
          { t: 1.17, dur: 0.12, f1: 540, f2: 1620 },
          { t: 1.29, dur: 0.16, f1: 780, f2: 1260 },
          { t: 1.45, dur: 0.36, f1: 490, f2: 870 },
        ],
      },
      camino_angosto: {
        spoken: '¡Este camino es angosto y septiembre!',
        pitch: 0.92,
        rate: 1.1,
        syllables: [
          { t: 0.0, dur: 0.12, f1: 520, f2: 1650 },
          { t: 0.12, dur: 0.11, f1: 540, f2: 1600 },
          { t: 0.24, dur: 0.13, f1: 740, f2: 1240 },
          { t: 0.37, dur: 0.12, f1: 320, f2: 2050 },
          { t: 0.49, dur: 0.13, f1: 500, f2: 880 },
          { t: 0.63, dur: 0.11, f1: 540, f2: 1620 },
          { t: 0.75, dur: 0.13, f1: 760, f2: 1250 },
          { t: 0.88, dur: 0.13, f1: 510, f2: 900 },
          { t: 1.01, dur: 0.12, f1: 500, f2: 880 },
          { t: 1.14, dur: 0.1, f1: 320, f2: 2080 },
          { t: 1.25, dur: 0.13, f1: 540, f2: 1620 },
          { t: 1.38, dur: 0.14, f1: 550, f2: 1640 },
          { t: 1.52, dur: 0.32, f1: 530, f2: 1580 },
        ],
      },
      puta_chupa: {
        spoken: '¡Puta chupa, te chupas las ostias!',
        pitch: 0.89,
        rate: 1.14,
        syllables: [
          { t: 0.0, dur: 0.14, f1: 360, f2: 840 },
          { t: 0.14, dur: 0.14, f1: 760, f2: 1250 },
          { t: 0.29, dur: 0.14, f1: 360, f2: 840 },
          { t: 0.43, dur: 0.16, f1: 760, f2: 1260 },
          { t: 0.62, dur: 0.11, f1: 540, f2: 1620 },
          { t: 0.74, dur: 0.14, f1: 360, f2: 840 },
          { t: 0.88, dur: 0.14, f1: 760, f2: 1250 },
          { t: 1.03, dur: 0.12, f1: 750, f2: 1240 },
          { t: 1.16, dur: 0.16, f1: 500, f2: 880 },
          { t: 1.32, dur: 0.36, f1: 740, f2: 1260 },
        ],
      },
      puta_gorda: {
        spoken: '¡Puta gorda!',
        pitch: 0.88,
        rate: 1.12,
        syllables: [
          { t: 0.0, dur: 0.15, f1: 360, f2: 840 },
          { t: 0.15, dur: 0.16, f1: 760, f2: 1260 },
          { t: 0.33, dur: 0.18, f1: 500, f2: 880 },
          { t: 0.51, dur: 0.38, f1: 760, f2: 1250 },
        ],
      },
      no_me_acerco: {
        spoken: '¡No me acerco a tu raja ni para una paja!',
        pitch: 0.9,
        rate: 1.15,
        syllables: [
          { t: 0.0, dur: 0.12, f1: 500, f2: 880 },
          { t: 0.12, dur: 0.11, f1: 540, f2: 1620 },
          { t: 0.24, dur: 0.11, f1: 750, f2: 1240 },
          { t: 0.35, dur: 0.13, f1: 540, f2: 1620 },
          { t: 0.48, dur: 0.12, f1: 500, f2: 880 },
          { t: 0.61, dur: 0.09, f1: 750, f2: 1240 },
          { t: 0.71, dur: 0.11, f1: 360, f2: 840 },
          { t: 0.83, dur: 0.14, f1: 760, f2: 1250 },
          { t: 0.97, dur: 0.14, f1: 760, f2: 1250 },
          { t: 1.12, dur: 0.11, f1: 320, f2: 2050 },
          { t: 1.24, dur: 0.12, f1: 750, f2: 1240 },
          { t: 1.36, dur: 0.11, f1: 750, f2: 1240 },
          { t: 1.48, dur: 0.13, f1: 360, f2: 840 },
          { t: 1.62, dur: 0.14, f1: 760, f2: 1250 },
          { t: 1.76, dur: 0.34, f1: 760, f2: 1260 },
        ],
      },
      puta_guarra: {
        spoken: '¡Eres una puta guarra!',
        pitch: 0.9,
        rate: 1.14,
        syllables: [
          { t: 0.0, dur: 0.12, f1: 520, f2: 1650 },
          { t: 0.12, dur: 0.13, f1: 540, f2: 1600 },
          { t: 0.26, dur: 0.12, f1: 360, f2: 840 },
          { t: 0.38, dur: 0.12, f1: 750, f2: 1240 },
          { t: 0.51, dur: 0.14, f1: 360, f2: 840 },
          { t: 0.65, dur: 0.14, f1: 760, f2: 1260 },
          { t: 0.8, dur: 0.16, f1: 760, f2: 1240 },
          { t: 0.96, dur: 0.38, f1: 760, f2: 1260 },
        ],
      },
      eres_zorron: {
        spoken: '¡Eres una puta guarra, vamos a ver, eres un zorrón!',
        pitch: 0.89,
        rate: 1.15,
        syllables: [
          { t: 0.0, dur: 0.11, f1: 520, f2: 1650 },
          { t: 0.11, dur: 0.12, f1: 540, f2: 1600 },
          { t: 0.24, dur: 0.11, f1: 360, f2: 840 },
          { t: 0.36, dur: 0.13, f1: 360, f2: 840 },
          { t: 0.49, dur: 0.12, f1: 760, f2: 1250 },
          { t: 0.62, dur: 0.14, f1: 760, f2: 1240 },
          { t: 0.76, dur: 0.16, f1: 760, f2: 1260 },
          { t: 0.95, dur: 0.12, f1: 750, f2: 1240 },
          { t: 1.07, dur: 0.12, f1: 500, f2: 880 },
          { t: 1.2, dur: 0.09, f1: 750, f2: 1240 },
          { t: 1.3, dur: 0.14, f1: 540, f2: 1620 },
          { t: 1.47, dur: 0.11, f1: 520, f2: 1650 },
          { t: 1.58, dur: 0.11, f1: 540, f2: 1600 },
          { t: 1.7, dur: 0.11, f1: 360, f2: 840 },
          { t: 1.82, dur: 0.14, f1: 500, f2: 880 },
          { t: 1.96, dur: 0.42, f1: 500, f2: 880 },
        ],
      },
      es_tu_hermana: {
        spoken: '¿Es tu hermana? ¡Tiene pinta de zorra!',
        pitch: 0.92,
        rate: 1.12,
        syllables: [
          { t: 0.0, dur: 0.12, f1: 540, f2: 1620 },
          { t: 0.12, dur: 0.11, f1: 360, f2: 840 },
          { t: 0.24, dur: 0.12, f1: 540, f2: 1600 },
          { t: 0.36, dur: 0.14, f1: 760, f2: 1250 },
          { t: 0.5, dur: 0.18, f1: 750, f2: 1240 },
          { t: 0.72, dur: 0.13, f1: 520, f2: 1640 },
          { t: 0.85, dur: 0.11, f1: 540, f2: 1600 },
          { t: 0.97, dur: 0.13, f1: 320, f2: 2050 },
          { t: 1.1, dur: 0.12, f1: 750, f2: 1240 },
          { t: 1.23, dur: 0.1, f1: 540, f2: 1600 },
          { t: 1.34, dur: 0.14, f1: 500, f2: 880 },
          { t: 1.48, dur: 0.4, f1: 760, f2: 1260 },
        ],
      },
      chocho_truchazo: {
        spoken: '¡Te huele el chocho a truchazo!',
        pitch: 0.91,
        rate: 1.12,
        syllables: [
          { t: 0.0, dur: 0.11, f1: 540, f2: 1620 },
          { t: 0.11, dur: 0.12, f1: 360, f2: 840 },
          { t: 0.23, dur: 0.11, f1: 540, f2: 1600 },
          { t: 0.35, dur: 0.11, f1: 520, f2: 1640 },
          { t: 0.47, dur: 0.14, f1: 500, f2: 880 },
          { t: 0.61, dur: 0.13, f1: 500, f2: 880 },
          { t: 0.75, dur: 0.09, f1: 750, f2: 1240 },
          { t: 0.85, dur: 0.13, f1: 360, f2: 840 },
          { t: 0.98, dur: 0.14, f1: 760, f2: 1250 },
          { t: 1.12, dur: 0.38, f1: 500, f2: 880 },
        ],
      },
      hazte_un_filete: {
        spoken: '¡Hazte un filete!',
        pitch: 0.92,
        rate: 1.12,
        syllables: [
          { t: 0.0, dur: 0.14, f1: 750, f2: 1240 },
          { t: 0.14, dur: 0.12, f1: 540, f2: 1620 },
          { t: 0.27, dur: 0.12, f1: 360, f2: 840 },
          { t: 0.4, dur: 0.12, f1: 320, f2: 2050 },
          { t: 0.52, dur: 0.13, f1: 540, f2: 1600 },
          { t: 0.65, dur: 0.36, f1: 540, f2: 1620 },
        ],
      },
      comer_richelier: {
        spoken: '¡Te voy a comer el Richi, te voy a comer el Richelier!',
        pitch: 0.9,
        rate: 1.14,
        syllables: [
          { t: 0.0, dur: 0.11, f1: 540, f2: 1620 },
          { t: 0.11, dur: 0.12, f1: 510, f2: 900 },
          { t: 0.24, dur: 0.09, f1: 750, f2: 1240 },
          { t: 0.34, dur: 0.12, f1: 500, f2: 880 },
          { t: 0.46, dur: 0.13, f1: 540, f2: 1620 },
          { t: 0.6, dur: 0.1, f1: 520, f2: 1640 },
          { t: 0.71, dur: 0.13, f1: 320, f2: 2050 },
          { t: 0.84, dur: 0.16, f1: 320, f2: 2100 },
          { t: 1.03, dur: 0.11, f1: 540, f2: 1620 },
          { t: 1.14, dur: 0.12, f1: 510, f2: 900 },
          { t: 1.27, dur: 0.09, f1: 750, f2: 1240 },
          { t: 1.37, dur: 0.12, f1: 500, f2: 880 },
          { t: 1.49, dur: 0.13, f1: 540, f2: 1620 },
          { t: 1.63, dur: 0.1, f1: 520, f2: 1640 },
          { t: 1.74, dur: 0.12, f1: 320, f2: 2050 },
          { t: 1.86, dur: 0.13, f1: 540, f2: 1620 },
          { t: 1.99, dur: 0.38, f1: 540, f2: 1650 },
        ],
      },
      meter_doblada: {
        spoken: '¡Te las voy a meter doblada!',
        pitch: 0.89,
        rate: 1.14,
        syllables: [
          { t: 0.0, dur: 0.11, f1: 540, f2: 1620 },
          { t: 0.11, dur: 0.12, f1: 750, f2: 1240 },
          { t: 0.24, dur: 0.13, f1: 510, f2: 900 },
          { t: 0.38, dur: 0.09, f1: 750, f2: 1240 },
          { t: 0.48, dur: 0.12, f1: 540, f2: 1620 },
          { t: 0.6, dur: 0.14, f1: 550, f2: 1640 },
          { t: 0.75, dur: 0.13, f1: 500, f2: 880 },
          { t: 0.88, dur: 0.15, f1: 760, f2: 1250 },
          { t: 1.03, dur: 0.38, f1: 760, f2: 1260 },
        ],
      },
      calipo: {
        spoken: '¡Te las comes doblada como el calipo!',
        pitch: 0.91,
        rate: 1.13,
        syllables: [
          { t: 0.0, dur: 0.11, f1: 540, f2: 1620 },
          { t: 0.11, dur: 0.11, f1: 750, f2: 1240 },
          { t: 0.23, dur: 0.13, f1: 500, f2: 880 },
          { t: 0.36, dur: 0.12, f1: 540, f2: 1620 },
          { t: 0.49, dur: 0.13, f1: 500, f2: 880 },
          { t: 0.62, dur: 0.14, f1: 760, f2: 1250 },
          { t: 0.76, dur: 0.13, f1: 760, f2: 1250 },
          { t: 0.9, dur: 0.12, f1: 500, f2: 880 },
          { t: 1.02, dur: 0.12, f1: 500, f2: 880 },
          { t: 1.15, dur: 0.12, f1: 750, f2: 1240 },
          { t: 1.27, dur: 0.14, f1: 320, f2: 2050 },
          { t: 1.41, dur: 0.38, f1: 500, f2: 880 },
        ],
      },
      calipos_rodillas: {
        spoken: '¡Eres tan guarra que te comes los calipos de rodillas!',
        pitch: 0.9,
        rate: 1.14,
        syllables: [
          { t: 0.0, dur: 0.11, f1: 520, f2: 1650 },
          { t: 0.11, dur: 0.11, f1: 540, f2: 1600 },
          { t: 0.23, dur: 0.12, f1: 750, f2: 1240 },
          { t: 0.36, dur: 0.14, f1: 760, f2: 1240 },
          { t: 0.5, dur: 0.14, f1: 760, f2: 1260 },
          { t: 0.65, dur: 0.1, f1: 540, f2: 1620 },
          { t: 0.76, dur: 0.1, f1: 540, f2: 1620 },
          { t: 0.87, dur: 0.12, f1: 500, f2: 880 },
          { t: 0.99, dur: 0.12, f1: 540, f2: 1620 },
          { t: 1.12, dur: 0.11, f1: 500, f2: 880 },
          { t: 1.24, dur: 0.12, f1: 750, f2: 1240 },
          { t: 1.36, dur: 0.12, f1: 320, f2: 2050 },
          { t: 1.48, dur: 0.12, f1: 500, f2: 880 },
          { t: 1.61, dur: 0.1, f1: 540, f2: 1600 },
          { t: 1.72, dur: 0.12, f1: 500, f2: 880 },
          { t: 1.84, dur: 0.13, f1: 320, f2: 2050 },
          { t: 1.97, dur: 0.38, f1: 760, f2: 1250 },
        ],
      },
      rayas_sombra: {
        spoken: '¡Ponte unas rayas que hagan sombra!',
        pitch: 0.92,
        rate: 1.12,
        syllables: [
          { t: 0.0, dur: 0.12, f1: 500, f2: 880 },
          { t: 0.13, dur: 0.11, f1: 540, f2: 1620 },
          { t: 0.25, dur: 0.12, f1: 350, f2: 850 },
          { t: 0.38, dur: 0.13, f1: 760, f2: 1240 },
          { t: 0.52, dur: 0.14, f1: 760, f2: 1250 },
          { t: 0.67, dur: 0.13, f1: 750, f2: 1250 },
          { t: 0.81, dur: 0.11, f1: 540, f2: 1620 },
          { t: 0.93, dur: 0.13, f1: 760, f2: 1240 },
          { t: 1.07, dur: 0.13, f1: 750, f2: 1250 },
          { t: 1.21, dur: 0.15, f1: 500, f2: 880 },
          { t: 1.37, dur: 0.36, f1: 760, f2: 1250 },
        ],
      },
      estoy_hinchado: {
        spoken: '¡Estoy hinchado, sabes!',
        pitch: 0.86,
        rate: 1.04,
        syllables: [
          { t: 0.0, dur: 0.12, f1: 540, f2: 1620 },
          { t: 0.13, dur: 0.14, f1: 500, f2: 880 },
          { t: 0.28, dur: 0.12, f1: 320, f2: 2050 },
          { t: 0.41, dur: 0.14, f1: 760, f2: 1250 },
          { t: 0.56, dur: 0.14, f1: 500, f2: 880 },
          { t: 0.71, dur: 0.14, f1: 760, f2: 1250 },
          { t: 0.86, dur: 0.32, f1: 540, f2: 1620 },
        ],
      },
      petar_bull: {
        spoken: '¡Te van a petar el bull!',
        pitch: 0.88,
        rate: 1.1,
        syllables: [
          { t: 0.0, dur: 0.11, f1: 540, f2: 1620 },
          { t: 0.12, dur: 0.12, f1: 760, f2: 1250 },
          { t: 0.25, dur: 0.11, f1: 760, f2: 1250 },
          { t: 0.37, dur: 0.12, f1: 540, f2: 1620 },
          { t: 0.5, dur: 0.14, f1: 760, f2: 1250 },
          { t: 0.65, dur: 0.11, f1: 540, f2: 1620 },
          { t: 0.77, dur: 0.36, f1: 350, f2: 850 },
        ],
      },
      con_armonia: {
        spoken: 'Con armonía...',
        pitch: 0.82,
        rate: 0.96,
        syllables: [
          { t: 0.0, dur: 0.14, f1: 500, f2: 880 },
          { t: 0.15, dur: 0.14, f1: 750, f2: 1240 },
          { t: 0.3, dur: 0.16, f1: 500, f2: 880 },
          { t: 0.47, dur: 0.18, f1: 320, f2: 2050 },
          { t: 0.66, dur: 0.36, f1: 760, f2: 1250 },
        ],
      },
    };

    const preset = shoutPresets[shout];
    const shoutVoices = [128, 164, 205];

    shoutVoices.forEach((basePitch) => {
      preset.syllables.forEach((syl) => {
        this.triggerFormantBurst(
          now + syl.t,
          syl.dur,
          basePitch * 1.15,
          basePitch * 0.92,
          syl.f1,
          syl.f2,
          0.3
        );
      });
    });

    this.playSnare(now, 0.38);
    this.playDistortedGuitar(82.41, 0.5, 0.14);
    this.playDistortedGuitar(123.47, 0.5, 0.11);

    const style = options?.voiceStyle ?? 'normal';
    const effectivePitch = options?.pitch ?? preset.pitch;
    const effectiveRate = options?.rate ?? preset.rate;

    if (isHfMaleVoice(style)) {
      const utteranceId = ++this.activeUtteranceId;
      this.speechTimeline = null;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      void this.speakWithHuggingFaceVoice(
        preset.spoken,
        style,
        utteranceId,
        effectivePitch,
        effectiveRate,
        {
          onAudioStart: options?.onAudioStart,
          onLoadingProgress: options?.onLoadingProgress,
          onEnd: options?.onEnd,
        }
      );
      return -1;
    }

    const timelineMs = this.startSpeechTimeline(preset.spoken, effectiveRate);
    const estMs = Math.max(900, Math.round(timelineMs));
    options?.onAudioStart?.(estMs);
    this.speakSpanish(
      preset.spoken,
      effectivePitch,
      effectiveRate,
      1.0,
      options?.onEnd,
      style
    );
    return estMs;
  }
}

export const thrashSynth = new ThrashSynthEngine();
