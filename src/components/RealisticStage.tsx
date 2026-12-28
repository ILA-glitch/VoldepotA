import React, { useEffect, useMemo, useRef, useState } from 'react';
import { thrashSynth, type ShoutWord } from '../audio/thrashSynth';
import { DEFAULT_CHARACTER_APPEARANCE } from '../data/characterAppearance';
import { TransparentActor } from './TransparentActor';
import type {
  ActionModeType,
  BandMemberId,
  CameraMode,
  CastMemberId,
  CharacterAppearance,
  SceneBackdropId,
  SpeechGestureMode,
} from '../types/game';

const BACKDROP_URLS: Record<SceneBackdropId, string> = {
  campus_deusto: '/src/assets/images/deusto_volldepota_txus_1796688832427.jpg',
  bar_yunque: '/src/assets/images/bar_volldepota_txus_1796688832446.jpg',
  callejon_bilbao: '/src/assets/images/callejon_slayer_posters_1796688750227.jpg',
  metro_bilbao: '/src/assets/images/real_metro_bilbao_1796458034702.jpg',
  biblioteca_clausurada: '/src/assets/images/real_biblioteca_clausurada_1796458034557.jpg',
  concierto_slayer: '/src/assets/images/concierto_volldepota_escenario_1798416714388.jpg',
};

export const PROTAGONIST_CAST: Record<
  BandMemberId,
  { name: string; role: string; photoUrl: string }
> = {
  iker: {
    name: 'Iker',
    role: 'Bajo, Guitarra y Voz',
    photoUrl: '/src/assets/images/iker_musculado_1796687101467.jpg',
  },
  oihan: {
    name: 'Oihan',
    role: 'Guitarra y Batería',
    photoUrl: '/src/assets/images/oihan_musculado_1796687101436.jpg',
  },
  boni: {
    name: 'Ibon (Boni)',
    role: 'Guitarra y Voz',
    photoUrl: '/src/assets/images/boni_musculado_1796687101930.jpg',
  },
};

export const MOUTH_POSITIONS: Record<BandMemberId, { xPct: number; yPct: number; wPct: number }> = {
  iker: { xPct: 49.5, yPct: 13.0, wPct: 4.4 },
  oihan: { xPct: 49.6, yPct: 14.3, wPct: 4.2 },
  boni: { xPct: 49.7, yPct: 13.6, wPct: 4.4 },
};

export type VoiceCharacterId = BandMemberId | 'todos';

interface RealisticStageProps {
  backdrop: SceneBackdropId;
  locationName: string;
  timeLabel: string;
  presentProtagonists: BandMemberId[];
  supportingCastLabel?: string;
  activeSpeaker: CastMemberId;
  selectedVoiceCharacter?: VoiceCharacterId;
  onSelectVoiceCharacter?: (id: BandMemberId) => void;
  isActionScene: boolean;
  actionType?: ActionModeType;
  smokingLaughMoment?: boolean;
  isLaughingBurst?: boolean;
  isShoutingBurst?: boolean;
  isSceneSpeaking?: boolean;
  speakerDisplayTitle?: string;
  shoutWord?: ShoutWord;
  customShoutText?: string | null;
  vinylPropPresent?: boolean;
  dynamicLyricLine?: string;
  beatIndex: number;
  isSnareHit: boolean;
  distortionEnabled: boolean;
  actionHits: number;
  actionTargetHits: number;
  onActionStrike?: () => void;
  onSmokeLaugh?: () => void;
  memberAppearance?: Record<BandMemberId, CharacterAppearance>;
  gestureMode?: SpeechGestureMode;
}

const CAMERA_SEQUENCE: CameraMode[] = [
  'WIDE',
  'ZOOM_IKER',
  'DUTCH_TILT',
  'CLOSE_BONI',
  'CRASH_ZOOM',
  'CLOSE_OIHAN',
];

const MEMBER_PHASE: Record<BandMemberId, number> = {
  iker: 0,
  oihan: 2.1,
  boni: 4.2,
};

export const RealisticStage: React.FC<RealisticStageProps> = ({
  backdrop,
  locationName,
  timeLabel,
  presentProtagonists,
  supportingCastLabel,
  activeSpeaker,
  selectedVoiceCharacter = 'boni',
  onSelectVoiceCharacter,
  isActionScene,
  actionType = 'none',
  smokingLaughMoment = false,
  isLaughingBurst = false,
  isShoutingBurst = false,
  isSceneSpeaking = false,
  speakerDisplayTitle,
  shoutWord = 'volldepota',
  customShoutText = null,
  vinylPropPresent = false,
  dynamicLyricLine,
  beatIndex,
  isSnareHit,
  distortionEnabled,
  actionHits,
  actionTargetHits,
  onActionStrike,
  onSmokeLaugh,
  memberAppearance = DEFAULT_CHARACTER_APPEARANCE,
  gestureMode = 'alternar',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [animTime, setAnimTime] = useState(0);
  const [isSpeakingPulse, setIsSpeakingPulse] = useState(false);
  const [focusTurnIndex, setFocusTurnIndex] = useState(0);
  const wasSpeechActiveRef = useRef(false);
  const lastSpokenMemberRef = useRef<BandMemberId | null>(null);
  const backdropUrl = BACKDROP_URLS[backdrop];

  useEffect(() => {
    setImgFailed(false);
  }, [backdropUrl]);

  useEffect(() => {
    setIsSpeakingPulse(true);
    const timer = window.setTimeout(() => {
      setIsSpeakingPulse(false);
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [activeSpeaker, locationName, timeLabel]);

  // Continuous 60fps kinetic choreography for idle swaying, talking gestures, laughing & thrash moshing
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setAnimTime((now - start) / 1000);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Rapid camera cuts synced to the 175 BPM thrash beat during action scenes
  const cameraMode: CameraMode = useMemo(() => {
    if (!isActionScene) return 'WIDE';
    const seqIndex = Math.floor(beatIndex / 4) % CAMERA_SEQUENCE.length;
    return CAMERA_SEQUENCE[seqIndex];
  }, [isActionScene, beatIndex]);

  const activeProtagonistSpeaking: BandMemberId | null = useMemo(() => {
    if (isShoutingBurst) {
      return selectedVoiceCharacter === 'todos' ? null : selectedVoiceCharacter;
    }
    if (isSceneSpeaking && (activeSpeaker === 'iker' || activeSpeaker === 'oihan' || activeSpeaker === 'boni')) {
      return activeSpeaker;
    }
    return null;
  }, [isShoutingBurst, selectedVoiceCharacter, isSceneSpeaking, activeSpeaker]);

  // Rotate which band member recovers focus after each speech finishes or while resting on stage
  useEffect(() => {
    const speechNow = isShoutingBurst || isSceneSpeaking;
    if (speechNow) {
      if (activeProtagonistSpeaking) {
        lastSpokenMemberRef.current = activeProtagonistSpeaking;
      }
      wasSpeechActiveRef.current = true;
      return;
    }

    if (wasSpeechActiveRef.current) {
      wasSpeechActiveRef.current = false;
      setFocusTurnIndex((prev) => {
        if (presentProtagonists.length <= 1) return 0;
        const lastIdx = lastSpokenMemberRef.current
          ? presentProtagonists.indexOf(lastSpokenMemberRef.current)
          : -1;
        return lastIdx >= 0
          ? (lastIdx + 1) % presentProtagonists.length
          : (prev + 1) % presentProtagonists.length;
      });
    }
  }, [isShoutingBurst, isSceneSpeaking, activeProtagonistSpeaking, presentProtagonists]);

  useEffect(() => {
    if (isShoutingBurst || isSceneSpeaking || isActionScene || presentProtagonists.length <= 1) {
      return;
    }
    const timer = window.setInterval(() => {
      setFocusTurnIndex((prev) => (prev + 1) % presentProtagonists.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isShoutingBurst, isSceneSpeaking, isActionScene, presentProtagonists.length]);

  const recoveredFocusMember: BandMemberId | null = useMemo(() => {
    if (presentProtagonists.length === 0) return null;
    return presentProtagonists[focusTurnIndex % presentProtagonists.length];
  }, [presentProtagonists, focusTurnIndex]);

  const cameraTransform = useMemo(() => {
    if (!isActionScene) {
      // Subtle alive handheld camera drift, plus first-person push-in when a character speaks
      const driftX = Math.sin(animTime * 0.7) * 0.6;
      const driftY = Math.cos(animTime * 0.5) * 0.4;
      if (isShoutingBurst || isSceneSpeaking) {
        const panX =
          activeProtagonistSpeaking === 'iker'
            ? 2.6
            : activeProtagonistSpeaking === 'boni'
            ? -2.6
            : 0;
        return `scale(1.09) translate(${(driftX * 0.5 + panX).toFixed(2)}%, ${(driftY * 0.5).toFixed(2)}%) rotate(0deg)`;
      }
      return `scale(1.02) translate(${driftX.toFixed(2)}%, ${driftY.toFixed(2)}%) rotate(0deg)`;
    }
    switch (cameraMode) {
      case 'ZOOM_IKER':
        return 'scale(1.18) translate(7%, -3%) rotate(-1.4deg)';
      case 'CLOSE_OIHAN':
        return 'scale(1.20) translate(0%, -4%) rotate(1.1deg)';
      case 'CLOSE_BONI':
        return 'scale(1.20) translate(-7%, -3%) rotate(-1.1deg)';
      case 'DUTCH_TILT':
        return 'scale(1.14) translate(1.5%, -1.5%) rotate(-2.8deg)';
      case 'CRASH_ZOOM':
        return isSnareHit
          ? 'scale(1.26) translate(0%, -4%) rotate(1.8deg)'
          : 'scale(1.16) translate(0%, -1.5%)';
      default:
        return 'scale(1.04) translate(0px, 0px)';
    }
  }, [isActionScene, cameraMode, isSnareHit, animTime, isShoutingBurst, isSceneSpeaking, activeProtagonistSpeaking]);

  const lyricWords = useMemo(() => {
    if (!dynamicLyricLine) return [];
    return dynamicLyricLine.split(/\s+/).filter(Boolean);
  }, [dynamicLyricLine]);

  const activeWordIndex = useMemo(() => {
    if (lyricWords.length === 0) return -1;
    return Math.floor(beatIndex / 2) % lyricWords.length;
  }, [lyricWords, beatIndex]);

  const showDistortion = distortionEnabled && isActionScene;

  const shoutText = customShoutText?.trim()
    ? customShoutText.trim().toUpperCase()
    : shoutWord === 'guripa'
    ? '¡GURIPA!'
    : shoutWord === 'mangui'
    ? '¡MANGUI!'
    : shoutWord === 'eterno_hostil'
    ? '¡ERES UN ETERNO HOSTIL!'
    : shoutWord === 'barrote_sucio'
    ? '¡ESTE BARROTE ESTÁ MUY SUCIO!'
    : shoutWord === 'chocho_bostezando'
    ? '¡TE VOY A DEJAR EL CHOCHO BOSTEZANDO!'
    : shoutWord === 'camino_angosto'
    ? '¡ESTE CAMINO ES ANGOSTO Y SEPTIEMBRE!'
    : shoutWord === 'puta_chupa'
    ? '¡PUTA CHUPA, TE CHUPAS LAS OSTIAS!'
    : shoutWord === 'puta_gorda'
    ? '¡PUTA GORDA!'
    : shoutWord === 'no_me_acerco'
    ? '¡NO ME ACERCO A TU RAJA NI PARA UNA PAJA!'
    : shoutWord === 'puta_guarra'
    ? '¡ERES UNA PUTA GUARRA!'
    : shoutWord === 'eres_zorron'
    ? '¡ERES UNA PUTA GUARRA, VAMOS A VER, ERES UN ZORRÓN!'
    : shoutWord === 'es_tu_hermana'
    ? '¿ES TU HERMANA? ¡TIENE PINTA DE ZORRA!'
    : shoutWord === 'chocho_truchazo'
    ? '¡TE HUELE EL CHOCHO A TRUCHAZO!'
    : shoutWord === 'hazte_un_filete'
    ? '¡HAZTE UN FILETE!'
    : shoutWord === 'comer_richelier'
    ? '¡TE VOY A COMER EL RICHI, TE VOY A COMER EL RICHELIER!'
    : shoutWord === 'meter_doblada'
    ? '¡TE LAS VOY A METER DOBLADA!'
    : shoutWord === 'calipo'
    ? '¡TE LAS COMES DOBLADA COMO EL CALIPO!'
    : shoutWord === 'calipos_rodillas'
    ? '¡ERES TAN GUARRA QUE TE COMES LOS CALIPOS DE RODILLAS!'
    : shoutWord === 'rayas_sombra'
    ? '¡PONTE UNAS RAYAS QUE HAGAN SOMBRA!'
    : shoutWord === 'estoy_hinchado'
    ? '¡ESTOY HINCHADO, SABES!'
    : shoutWord === 'petar_bull'
    ? '¡TE VAN A PETAR EL BULL!'
    : shoutWord === 'con_armonia'
    ? '¡CON ARMONÍA!'
    : '¡VOLLDEPOTA!';

  return (
    <div className="w-full overflow-hidden rounded-lg border border-white/15 bg-[#090B10] shadow-2xl">
      {/* Top Stage Info & Action Bar placed cleanly ABOVE the viewport so faces are never covered */}
      <div className="bg-[#0F1219] border-b border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-200">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-amber-400">{locationName}</span>
          <span aria-hidden="true" className="text-zinc-500">·</span>
          <span className="font-mono-tab text-zinc-300">{timeLabel}</span>
          {supportingCastLabel && (
            <>
              <span aria-hidden="true" className="text-zinc-500">·</span>
              <span className="text-zinc-300">{supportingCastLabel}</span>
            </>
          )}
        </div>

        {isActionScene && (
          <div className="flex items-center gap-2 bg-red-950/80 px-2.5 py-1 rounded border border-red-500/40">
            <span className="font-mono-tab text-[11px] font-semibold text-red-200">
              CAM: {cameraMode}
            </span>
            <span aria-hidden="true" className="text-red-400">·</span>
            <span className="font-mono-tab text-[11px] text-amber-300">175 BPM</span>
          </div>
        )}
      </div>

      {/* Action Controls Bar above the photo stage */}
      {isActionScene && onActionStrike && (
        <div className="bg-[#151118] border-b border-red-500/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-zinc-100 font-medium">
              {actionType === 'vinyl_exorcism' && 'Destruye el vinilo de Freddie Mercury antes de que suene'}
              {actionType === 'metro_riff' && 'Aporrea el acorde desafinado para que abran el metro'}
              {actionType === 'library_chaos' && 'Descarga el solo thrash entre las estanterías'}
            </span>
            <div className="w-40 h-2 bg-zinc-800 rounded overflow-hidden">
              <div
                className="h-full bg-red-600 transition-transform duration-100 origin-left"
                style={{
                  width: '100%',
                  transform: `scaleX(${Math.min(1, actionHits / Math.max(1, actionTargetHits))})`,
                }}
              />
            </div>
            <span className="text-[11px] font-mono-tab text-amber-300">
              {actionHits} / {actionTargetHits} golpes
            </span>
          </div>

          <div className="flex items-center gap-2">
            {onSmokeLaugh && (
              <button
                type="button"
                onClick={onSmokeLaugh}
                className="px-3 py-1.5 text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-amber-300 border border-amber-500/40 rounded whitespace-nowrap shrink-0 transition-transform active:scale-95 cursor-pointer"
              >
                Calada y risa
              </button>
            )}
            <button
              type="button"
              onClick={onActionStrike}
              className="px-4 py-1.5 text-xs font-display tracking-wider uppercase bg-red-600 hover:bg-red-500 text-white border border-red-300/40 rounded shadow whitespace-nowrap shrink-0 transition-transform active:scale-95 cursor-pointer"
            >
              {actionType === 'vinyl_exorcism'
                ? 'Romper vinilo'
                : actionType === 'metro_riff'
                ? 'Aporrear acorde'
                : 'Solo de Thrash'}
            </button>
          </div>
        </div>
      )}

      {/* 16:9 Realistic Stage Viewport */}
      <div className="relative w-full aspect-video overflow-hidden bg-[#090B10]">
        {/* Camera Viewport Wrapper */}
        <div
          className={`relative w-full h-full transition-transform duration-150 ease-out ${
            showDistortion && isSnareHit ? 'thrash-shake-active' : ''
          }`}
          style={{ transform: cameraTransform }}
        >
          {/* Photorealistic Environment Backdrop */}
          {!imgFailed ? (
            <img
              src={backdropUrl}
              alt={locationName}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover select-none"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-900 via-[#1b141a] to-zinc-950 flex items-center justify-center">
              <span className="font-display text-2xl text-amber-400">{locationName}</span>
            </div>
          )}

          {/* Chromatic Aberration RGB Split Ghost Layers during Action Distortion */}
          {showDistortion && !imgFailed && (
            <>
              <img
                src={backdropUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover mix-blend-screen opacity-35"
                style={{
                  transform: isSnareHit ? 'translateX(-9px)' : 'translateX(-3px)',
                  filter: 'hue-rotate(15deg) saturate(1.7)',
                }}
              />
              <img
                src={backdropUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover mix-blend-screen opacity-30"
                style={{
                  transform: isSnareHit ? 'translateX(9px)' : 'translateX(3px)',
                  filter: 'hue-rotate(-145deg) saturate(1.6)',
                }}
              />
            </>
          )}

          {/* Atmospheric Stage Scrim */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/35" />

          {/* Realistic Smoke Haze when smoking or laughing */}
          {(smokingLaughMoment || isLaughingBurst) && (
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 30% 60%, rgba(226,232,240,0.22) 0%, transparent 45%), radial-gradient(circle at 70% 54%, rgba(226,232,240,0.2) 0%, transparent 42%)',
                transform: `translate(${Math.sin(animTime * 1.5) * 10}px, ${-Math.abs(Math.cos(animTime * 1.1) * 14)}px)`,
              }}
            />
          )}

          {/* Dynamic Kinetic Protagonist Actors sized cleanly in lower ~66% so headroom stays completely clear */}
          <div className="absolute inset-0 px-3 sm:px-8 flex items-end justify-center gap-2 sm:gap-6 pointer-events-none">
            {presentProtagonists.map((memberId) => {
              const member = PROTAGONIST_CAST[memberId];
              const isSelectedVoice =
                selectedVoiceCharacter === 'todos' || selectedVoiceCharacter === memberId;
              const isShoutingThisActor = isShoutingBurst && isSelectedVoice;
              const isSceneSpeakingThisActor =
                !isShoutingBurst && isSceneSpeaking && activeSpeaker === memberId;
              const isActivelyPronouncing = isShoutingThisActor || isSceneSpeakingThisActor;
              const isSingleFirstPerson =
                (isShoutingThisActor && selectedVoiceCharacter !== 'todos') ||
                isSceneSpeakingThisActor;
              const isSpeaking = isShoutingBurst
                ? isShoutingThisActor
                : isSceneSpeaking
                ? activeSpeaker === memberId
                : recoveredFocusMember === memberId;
              const phase = MEMBER_PHASE[memberId];
              const laughingActive = smokingLaughMoment || isLaughingBurst;

              const anySpeechActive = isShoutingBurst || isSceneSpeaking;

              let moveX = Math.sin(animTime * 1.4 + phase) * 5;
              let moveY = Math.sin(animTime * 2.5 + phase) * 4;
              let rot = Math.sin(animTime * 1.8 + phase) * 1.8;
              let mouthOpen = 0;

              if (isSpeaking && !isActionScene && !isShoutingBurst && !isSceneSpeaking) {
                moveY -= 5 + Math.abs(Math.sin(animTime * 5.2 + phase)) * 3;
                rot = Math.sin(animTime * 3.8 + phase) * 2.1;
                if (isSpeakingPulse) {
                  mouthOpen = 0.2 + 0.65 * Math.abs(Math.sin(animTime * 16 + phase));
                }
              }

              if (laughingActive && !isActionScene && !anySpeechActive) {
                moveY -= Math.abs(Math.sin(animTime * 10 + phase)) * 10;
                moveX += Math.sin(animTime * 5 + phase) * 5;
                rot = Math.sin(animTime * 8 + phase) * 4.0;
                mouthOpen = 0.22 + 0.78 * Math.max(0, Math.sin(animTime * 21 + phase * 0.4));
              }

              if (isActionScene) {
                const beatKick = beatIndex % 2 === 0 ? -1 : 1;
                moveX = Math.sin(animTime * 6.5 + phase) * 14 + beatKick * 4;
                moveY = -Math.abs(Math.sin(animTime * 11 + phase)) * 12 - (isSnareHit ? 6 : 0);
                rot = Math.sin(animTime * 9 + phase) * 5.0;
                if (laughingActive) {
                  mouthOpen = 0.25 + 0.75 * Math.max(0, Math.sin(animTime * 21 + phase * 0.4));
                } else if (memberId === 'boni' || isSpeaking) {
                  mouthOpen = 0.28 + 0.65 * Math.abs(Math.sin(animTime * 15 + phase));
                }
              }

              if (isActivelyPronouncing) {
                const speechMouth = thrashSynth.getSpeechMouthOpen();
                const effectiveMouth =
                  speechMouth > 0.01
                    ? speechMouth
                    : 0.22 + 0.62 * Math.abs(Math.sin(animTime * 14 + phase));
                mouthOpen = effectiveMouth;
                moveY = -4 - effectiveMouth * 4;
                moveX = Math.sin(animTime * 6.5 + phase) * 2.0;
                rot = Math.sin(animTime * 5 + phase) * 1.6;
              } else if (anySpeechActive) {
                mouthOpen = 0;
              }

              const centerShiftPct = isSingleFirstPerson
                ? memberId === 'iker'
                  ? 22
                  : memberId === 'boni'
                  ? -22
                  : 0
                : 0;
              const isCamSpotlight =
                isActionScene &&
                ((cameraMode === 'ZOOM_IKER' && memberId === 'iker') ||
                  (cameraMode === 'CLOSE_OIHAN' && memberId === 'oihan') ||
                  (cameraMode === 'CLOSE_BONI' && memberId === 'boni'));

              const zoomScale = isSingleFirstPerson
                ? 1.56
                : isActivelyPronouncing
                ? 1.24
                : anySpeechActive
                ? 0.88
                : isCamSpotlight
                ? 1.14
                : isSpeaking
                ? 1.1
                : 0.96;

              return (
                <div
                  key={memberId}
                  onClick={
                    !isActionScene && onSelectVoiceCharacter
                      ? () => onSelectVoiceCharacter(memberId)
                      : undefined
                  }
                  title={
                    !isActionScene && onSelectVoiceCharacter
                      ? `Seleccionar a ${member.name} para hablar`
                      : undefined
                  }
                  className={`relative h-[64%] sm:h-[67%] aspect-[3/4] max-w-[30%] shrink-0 flex flex-col items-center justify-end transition-all duration-300 ease-out ${
                    !isActionScene && onSelectVoiceCharacter ? 'pointer-events-auto cursor-pointer' : ''
                  } ${
                    isActivelyPronouncing
                      ? 'z-20 brightness-110 opacity-100'
                      : anySpeechActive
                      ? 'z-0 opacity-35 brightness-55'
                      : isSpeaking || isActionScene
                      ? 'z-10 brightness-105 opacity-100'
                      : 'opacity-85 brightness-75'
                  }`}
                  style={{
                    transform: `translateX(${centerShiftPct}%) scale(${zoomScale})`,
                    transformOrigin: '50% 15%',
                  }}
                >
                  <div
                    className="w-full h-full flex flex-col items-center justify-end"
                    style={{
                      transform: `translate3d(${moveX.toFixed(1)}px, ${moveY.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`,
                      transformOrigin: '50% 25%',
                    }}
                  >
                    <TransparentActor
                      src={member.photoUrl}
                      alt={member.name}
                      mouthOpen={mouthOpen}
                      mouthPos={MOUTH_POSITIONS[memberId]}
                      shirtId={memberAppearance[memberId]?.shirtId}
                      bulgeSize={memberAppearance[memberId]?.bulgeSize}
                      gestureMode={gestureMode}
                      isGesturing={false}
                      className={
                        isActivelyPronouncing
                          ? 'drop-shadow-[0_0_26px_rgba(245,158,11,0.85)]'
                          : !anySpeechActive && isSpeaking
                          ? 'drop-shadow-[0_0_16px_rgba(245,158,11,0.45)]'
                          : isActionScene && isSnareHit
                          ? 'drop-shadow-[0_0_18px_rgba(220,38,38,0.55)]'
                          : 'drop-shadow-[0_12px_18px_rgba(0,0,0,0.85)]'
                      }
                    />
                  </div>
                  {!isSingleFirstPerson && (
                    <div
                      className={`absolute bottom-1.5 px-2.5 py-0.5 rounded bg-black/80 border flex items-center gap-1.5 text-[10px] sm:text-xs ${
                        isActivelyPronouncing || (!anySpeechActive && recoveredFocusMember === memberId)
                          ? 'border-amber-400/70'
                          : 'border-white/10'
                      }`}
                    >
                      <span
                        className={`font-semibold truncate ${
                          isActivelyPronouncing || (!anySpeechActive && isSpeaking)
                            ? 'text-amber-300'
                            : 'text-zinc-100'
                        }`}
                      >
                        {member.name}
                      </span>
                      <span aria-hidden="true" className="text-zinc-500 hidden sm:inline">
                        ·
                      </span>
                      <span className="text-zinc-400 hidden sm:inline truncate">{member.role}</span>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Realistic Freddie Mercury Vinyl Target Prop */}
            {vinylPropPresent && (
              <div
                className={`relative w-16 h-16 sm:w-22 sm:h-22 rounded-full bg-zinc-950 border-2 ${
                  isActionScene && isSnareHit ? 'border-red-500 scale-110' : 'border-amber-400/70'
                } shadow-2xl flex items-center justify-center shrink-0 mb-8`}
                style={{
                  transform: `rotate(${(animTime * (isActionScene ? 240 : 45)) % 360}deg)`,
                }}
              >
                <div className="w-12 h-12 sm:w-18 sm:h-18 rounded-full border border-white/10 flex items-center justify-center">
                  <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-red-700 flex items-center justify-center text-center">
                    <span className="text-[7px] font-bold text-amber-200 leading-tight">FREDDIE LP</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Laugh Callouts in upper side corners (never covering faces) */}
        {(smokingLaughMoment || isLaughingBurst) && (
          <div className="pointer-events-none absolute top-3 inset-x-4 sm:inset-x-8 flex justify-between z-20">
            <span className="smoke-callout font-display text-lg sm:text-xl text-amber-300 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              ¡JAJAJA!
            </span>
            <span
              className="smoke-callout font-display text-lg sm:text-xl text-zinc-100 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
              style={{ animationDelay: '0.45s' }}
            >
              ¡JA, JA, JAJA!
            </span>
          </div>
        )}

        {/* Group / Character Shout Overlay strictly inside the clear top sky above all heads */}
        {isShoutingBurst && (
          <div className="pointer-events-none absolute inset-x-4 top-2 sm:top-3 flex justify-center z-30">
            <div className="px-4 py-1 sm:px-5 sm:py-1.5 rounded bg-red-700/95 border border-amber-300/70 shadow-[0_0_24px_rgba(220,38,38,0.85)] thrash-shake-active">
              <span className="font-display text-lg sm:text-2xl tracking-wider text-amber-200 drop-shadow text-center block">
                {selectedVoiceCharacter !== 'todos'
                  ? `${PROTAGONIST_CAST[selectedVoiceCharacter].name.toUpperCase()}: ${shoutText}`
                  : shoutText}
              </span>
            </div>
          </div>
        )}

        {/* First-person foreground speaker badge when speaking zoomed in or supporting character is talking */}
        {(activeProtagonistSpeaking !== null || (isSceneSpeaking && !isShoutingBurst)) && (
          <div className="pointer-events-none absolute inset-x-4 bottom-2.5 flex justify-center z-30">
            <div className="px-4 py-1.5 rounded bg-black/90 border border-amber-400/80 shadow-[0_0_24px_rgba(245,158,11,0.35)] flex items-center gap-3">
              <div className="flex items-end gap-0.5 h-4">
                {[0.55, 1.0, 0.72, 0.9].map((mult, idx) => {
                  const mouth = thrashSynth.getSpeechMouthOpen();
                  const level = Math.max(0.2, Math.min(1, (mouth > 0.01 ? mouth : 0.45) * mult));
                  return (
                    <span
                      key={idx}
                      className="w-1 rounded-full bg-amber-400 transition-transform duration-75"
                      style={{ height: '100%', transform: `scaleY(${level.toFixed(2)})` }}
                    />
                  );
                })}
              </div>
              <span className="text-xs sm:text-sm font-bold text-amber-300">
                {activeProtagonistSpeaking !== null
                  ? `${PROTAGONIST_CAST[activeProtagonistSpeaking].name} · ${PROTAGONIST_CAST[activeProtagonistSpeaking].role}`
                  : speakerDisplayTitle || activeSpeaker}
              </span>
            </div>
          </div>
        )}

        {/* Realistic 35mm Film Grain & Action Strobe Overlay */}
        <div className="pointer-events-none absolute inset-0 film-grain-overlay opacity-75" />
        {showDistortion && isSnareHit && (
          <div className="pointer-events-none absolute inset-0 bg-red-600/15 mix-blend-overlay" />
        )}
      </div>

      {/* Dynamic Beat-Synced Subtitles placed cleanly BELOW the viewport so faces/bodies stay clear */}
      {dynamicLyricLine && lyricWords.length > 0 && (
        <div className="bg-[#0F1219] border-t border-white/10 px-4 py-2.5 flex justify-center">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 max-w-3xl text-center">
            {lyricWords.map((word, idx) => {
              const isActive = idx === activeWordIndex;
              return (
                <span
                  key={`${word}-${idx}`}
                  className={`font-display text-base sm:text-lg tracking-wide transition-transform duration-100 ${
                    isActive
                      ? 'text-amber-400 scale-110 beat-word-active'
                      : 'text-zinc-200 opacity-85'
                  }`}
                >
                  {word}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
