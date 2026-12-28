import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Ban, BookmarkPlus, Flame, Music, Pencil, RotateCcw, Settings, Shirt, Square, Trash2, Users, Volume2, VolumeX } from 'lucide-react';
import {
  isHfMaleVoice,
  thrashSynth,
  type HfVoiceProgress,
  type PhraseMood,
  type ShoutWord,
  type TtsVoiceStyle,
} from './audio/thrashSynth';
import { GroupChatView } from './components/GroupChatView';
import {
  MOUTH_POSITIONS,
  PROTAGONIST_CAST,
  RealisticStage,
  type VoiceCharacterId,
} from './components/RealisticStage';
import { TransparentActor } from './components/TransparentActor';
import { ProfilesView } from './components/ProfilesView';
import { SlayerConcertMinigame } from './components/SlayerConcertMinigame';
import {
  BULGE_OPTIONS,
  DEFAULT_CHARACTER_APPEARANCE,
  SHIRT_CATALOG,
  type ShirtOption,
} from './data/characterAppearance';
import {
  INITIAL_CHAT_MESSAGES,
  INITIAL_FEED_POSTS,
  INITIAL_PROFILES,
} from './data/socialData';
import { ENDINGS_CATALOG, STORY_NODES } from './data/storyData';
import type {
  AppTab,
  BandMemberId,
  BandProfile,
  BulgeSizeId,
  CastMemberId,
  CharacterAppearance,
  ChatMessage,
  DialogueChoice,
  FeedPost,
  GameState,
  ShirtId,
  SpeechGestureMode,
  StoryNode,
} from './types/game';

const STORAGE_PROFILES_KEY = 'volldepota_real_profiles_v7';
const STORAGE_POSTS_KEY = 'volldepota_real_posts_v28';
const STORAGE_ENDINGS_KEY = 'volldepota_real_endings_v1';
const STORAGE_SAVED_PHRASES_KEY = 'volldepota_saved_phrases_v1';
const STORAGE_APPEARANCE_KEY = 'volldepota_appearance_v1';

const ShirtPrintThumb: React.FC<{ shirt: ShirtOption }> = ({ shirt }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#121318';
      ctx.fillRect(0, 0, w, h);

      const sx = Math.round(img.width * shirt.crop.x);
      const sy = Math.round(img.height * shirt.crop.y);
      const sw = Math.max(8, Math.round(img.width * shirt.crop.w));
      const sh = Math.max(8, Math.round(img.height * shirt.crop.h));

      const scale = Math.min((w - 8) / sw, (h - 8) / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      ctx.drawImage(img, sx, sy, sw, sh, (w - dw) / 2, (h - dh) / 2, dw, dh);
    };
    img.src = shirt.sourceUrl;
  }, [shirt]);

  return (
    <canvas
      ref={canvasRef}
      width={112}
      height={76}
      className="w-full h-14 object-contain rounded bg-[#121318] border border-white/10"
    />
  );
};

const VOLLDEPOTA_PHRASES = [
  '¡VolldepotA!',
  '¡VoldepotA!',
  '¡Guripa!',
  '¡Mangui!',
  '¡Eres un eterno hostil!',
  '¡Este barrote está muy sucio!',
  '¡Te voy a dejar el chocho bostezando!',
  '¡Este camino es angosto y septiembre!',
  '¡Puta chupa, te chupas las ostias!',
  '¡Puta gorda!',
  '¡No me acerco a tu raja ni para una paja!',
  '¡Eres una puta guarra!',
  '¡Eres una puta guarra, vamos a ver, eres un zorrón!',
  '¡Me cago en tu reputa madre!',
  '¡En tu puta cara voy a vomitar hasta mi mandíbula desencajar!',
  '¡Me cago en tu reputa madre y en tu puta cara voy a vomitar hasta mi mandíbula desencajar!',
  '¿Es tu hermana? Tiene pinta de zorra',
  '¡Te huele el chocho a truchazo!',
  '¡Hazte un filete!',
  '¡Te voy a comer el Richi, te voy a comer el Richelier!',
  '¡Te las voy a meter doblada!',
  '¡Te las comes doblada como el calipo!',
  '¡Eres tan guarra que te comes los calipos de rodillas!',
  '¡Ponte unas rayas que hagan sombra!',
  '¡Estoy hinchado, sabes!',
  '¡Te van a petar el bull!',
  'Con armonía...',
];

function getCurrentClockTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('aventura');
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [currentNodeId, setCurrentNodeId] = useState<string>('intro_deusto');
  const [inventory, setInventory] = useState<string[]>(['Púa de Slayer desgastada']);
  const [stats, setStats] = useState({ euforia: 20, caos: 10, torpeza: 15 });
  const [actionHits, setActionHits] = useState(0);

  const [isMuted, setIsMuted] = useState(false);
  const [distortionEnabled, setDistortionEnabled] = useState(true);
  const [beatIndex, setBeatIndex] = useState(0);
  const [isSnareHit, setIsSnareHit] = useState(false);
  const [isLaughingBurst, setIsLaughingBurst] = useState(false);
  const [isShoutingBurst, setIsShoutingBurst] = useState(false);
  const [activeShoutWord, setActiveShoutWord] = useState<ShoutWord>('volldepota');
  const [customTtsText, setCustomTtsText] = useState('¡VolldepotA!');
  const [selectedVoiceCharacter, setSelectedVoiceCharacter] = useState<VoiceCharacterId>('boni');
  const [ttsTone, setTtsTone] = useState<TtsVoiceStyle>('normal');
  const [customShoutText, setCustomShoutText] = useState<string | null>(null);
  const [isSpeakingCustom, setIsSpeakingCustom] = useState(false);
  const [isSceneSpeaking, setIsSceneSpeaking] = useState(false);
  const [liveMouthOpen, setLiveMouthOpen] = useState(0);
  const [titleFocusIdx, setTitleFocusIdx] = useState(0);
  const [savedPhrases, setSavedPhrases] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SAVED_PHRASES_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [editingSavedPhrase, setEditingSavedPhrase] = useState<string | null>(null);
  const [selectedDropdownValue, setSelectedDropdownValue] = useState<string>('');
  const [hfLoadingProgress, setHfLoadingProgress] = useState<HfVoiceProgress | null>(null);
  const [phraseActionFeedback, setPhraseActionFeedback] = useState<'stored' | 'updated' | 'deleted' | null>(null);
  const [phraseMood, setPhraseMood] = useState<PhraseMood>('alegre');
  const [selectedStagePhrase, setSelectedStagePhrase] = useState<string>(VOLLDEPOTA_PHRASES[0]);
  const [gestureMode, setGestureMode] = useState<SpeechGestureMode>('alternar');
  const [appearanceEditMember, setAppearanceEditMember] = useState<BandMemberId>('iker');
  const [memberAppearance, setMemberAppearance] = useState<
    Record<BandMemberId, CharacterAppearance>
  >(() => {
    try {
      const saved = localStorage.getItem(STORAGE_APPEARANCE_KEY);
      if (!saved) return DEFAULT_CHARACTER_APPEARANCE;
      const parsed = JSON.parse(saved) as Partial<Record<BandMemberId, Partial<CharacterAppearance>>>;
      return {
        iker: { ...DEFAULT_CHARACTER_APPEARANCE.iker, ...parsed.iker },
        oihan: { ...DEFAULT_CHARACTER_APPEARANCE.oihan, ...parsed.oihan },
        boni: { ...DEFAULT_CHARACTER_APPEARANCE.boni, ...parsed.boni },
      };
    } catch {
      return DEFAULT_CHARACTER_APPEARANCE;
    }
  });

  const laughTimerRef = useRef<number | null>(null);
  const shoutTimerRef = useRef<number | null>(null);
  const comebackTimerRef = useRef<number | null>(null);
  const saveFeedbackTimerRef = useRef<number | null>(null);
  const speechRequestRef = useRef(0);
  const voldepotaUnisonStreakRef = useRef(0);
  const ttsInputRef = useRef<HTMLInputElement | null>(null);

  const [activeMember, setActiveMember] = useState<BandMemberId>('iker');
  const [profiles, setProfiles] = useState<Record<BandMemberId, BandProfile>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PROFILES_KEY);
      if (!saved) return INITIAL_PROFILES;
      const parsed = JSON.parse(saved) as Record<BandMemberId, BandProfile>;
      return {
        iker: { ...INITIAL_PROFILES.iker, ...parsed.iker, avatarUrl: INITIAL_PROFILES.iker.avatarUrl },
        oihan: { ...INITIAL_PROFILES.oihan, ...parsed.oihan, avatarUrl: INITIAL_PROFILES.oihan.avatarUrl },
        boni: {
          ...INITIAL_PROFILES.boni,
          ...parsed.boni,
          name: parsed.boni?.name === 'Ibón (Boni)' ? INITIAL_PROFILES.boni.name : (parsed.boni?.name ?? INITIAL_PROFILES.boni.name),
          avatarUrl: INITIAL_PROFILES.boni.avatarUrl,
        },
      };
    } catch {
      return INITIAL_PROFILES;
    }
  });

  const [posts, setPosts] = useState<FeedPost[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_POSTS_KEY);
      return saved ? (JSON.parse(saved) as FeedPost[]) : INITIAL_FEED_POSTS;
    } catch {
      return INITIAL_FEED_POSTS;
    }
  });

  const [unlockedEndings, setUnlockedEndings] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ENDINGS_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(INITIAL_CHAT_MESSAGES);

  const currentNode = STORY_NODES[currentNodeId] ?? STORY_NODES.intro_deusto;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROFILES_KEY, JSON.stringify(profiles));
    } catch {
      // ignore storage errors
    }
  }, [profiles]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_APPEARANCE_KEY, JSON.stringify(memberAppearance));
    } catch {
      // ignore storage errors
    }
  }, [memberAppearance]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(posts));
    } catch {
      // ignore storage errors
    }
  }, [posts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ENDINGS_KEY, JSON.stringify(unlockedEndings));
    } catch {
      // ignore storage errors
    }
  }, [unlockedEndings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_PHRASES_KEY, JSON.stringify(savedPhrases));
    } catch {
      // ignore storage errors
    }
  }, [savedPhrases]);

  useEffect(() => {
    const unsub = thrashSynth.subscribe((step, _isDownbeat, snare) => {
      setBeatIndex(step);
      setIsSnareHit(snare);
    });
    return () => {
      unsub();
      thrashSynth.stopMusic();
      if (laughTimerRef.current !== null) window.clearTimeout(laughTimerRef.current);
      if (shoutTimerRef.current !== null) window.clearTimeout(shoutTimerRef.current);
      if (saveFeedbackTimerRef.current !== null) window.clearTimeout(saveFeedbackTimerRef.current);
    };
  }, []);

  // 60fps lip-sync driver for Title Menu & off-stage preview (RealisticStage drives itself on aventura stage)
  useEffect(() => {
    const needsAppLipSync = isShoutingBurst && (gameState === 'TITLE_MENU' || activeTab !== 'aventura');
    if (!needsAppLipSync) {
      setLiveMouthOpen(0);
      return;
    }

    let rafId = 0;
    const tick = () => {
      setLiveMouthOpen(thrashSynth.getSpeechMouthOpen());
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isShoutingBurst, gameState, activeTab]);

  // Alternate which band member recovers focus on the title screen when idle or after speaking
  const titleWasShoutingRef = useRef(false);
  useEffect(() => {
    if (gameState !== 'TITLE_MENU') return;
    if (isShoutingBurst) {
      titleWasShoutingRef.current = true;
      return;
    }
    if (titleWasShoutingRef.current) {
      titleWasShoutingRef.current = false;
      const members: BandMemberId[] = ['iker', 'oihan', 'boni'];
      const curIdx =
        selectedVoiceCharacter !== 'todos' ? members.indexOf(selectedVoiceCharacter) : -1;
      setTitleFocusIdx((prev) => (curIdx >= 0 ? (curIdx + 1) % 3 : (prev + 1) % 3));
      return;
    }
    const timer = window.setInterval(() => {
      setTitleFocusIdx((prev) => (prev + 1) % 3);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [gameState, isShoutingBurst, selectedVoiceCharacter]);

  useEffect(() => {
    if (gameState === 'TITLE_MENU') {
      thrashSynth.stopMusic();
      return;
    }

    if (currentNode.isActionScene) {
      thrashSynth.startMusic(
        currentNode.actionType === 'library_chaos' || currentNode.actionType === 'slayer_concert'
          ? 'chaos'
          : 'thrash'
      );
    } else if (gameState === 'PLAYING' || gameState === 'ENDING') {
      thrashSynth.startMusic('chill');
    }
  }, [gameState, currentNode.isActionScene, currentNode.actionType]);

  useEffect(() => {
    if (currentNode.isEnding && currentNode.endingId) {
      setGameState('ENDING');
      setUnlockedEndings((prev) =>
        prev.includes(currentNode.endingId!) ? prev : [...prev, currentNode.endingId!]
      );
    }
  }, [currentNode]);

  const appendSystemChat = useCallback((senderId: CastMemberId, senderName: string, text: string) => {
    setChatMessages((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderId,
        senderName,
        text,
        time: getCurrentClockTime(),
      },
    ]);
  }, []);

  const getStoryVoiceParams = useCallback(
    (speaker: CastMemberId, userTone: TtsVoiceStyle) => {
      const isFemale =
        speaker === 'tamara' ||
        speaker === 'chica' ||
        speaker === 'bibliotecaria' ||
        speaker === 'patricia' ||
        speaker === 'zurine' ||
        speaker === 'nagore' ||
        speaker === 'pitiki' ||
        speaker === 'sandra' ||
        speaker === 'olatz' ||
        speaker === 'janire';
      if (isFemale) {
        return { voiceStyle: 'femenina_sensual' as TtsVoiceStyle, pitch: 1.17, rate: 0.96 };
      }
      if (isHfMaleVoice(userTone)) {
        return { voiceStyle: userTone, pitch: 1.0, rate: 1.0 };
      }
      const map: Record<CastMemberId, { style: TtsVoiceStyle; pitch: number; rate: number }> = {
        boni: { style: userTone, pitch: 0.96, rate: 1.07 },
        iker: { style: userTone === 'normal' ? 'grave' : userTone, pitch: 0.82, rate: 1.03 },
        oihan: { style: userTone, pitch: 1.12, rate: 1.11 },
        fede: { style: userTone === 'normal' ? 'grave' : userTone, pitch: 0.78, rate: 1.02 },
        walden: { style: userTone === 'normal' ? 'grave' : userTone, pitch: 0.85, rate: 0.98 },
        shellok: { style: userTone === 'normal' ? 'aguda' : userTone, pitch: 1.15, rate: 1.13 },
        pitiki: { style: 'femenina_sensual', pitch: 1.15, rate: 0.99 },
        javi: { style: userTone, pitch: 0.92, rate: 1.05 },
        iban: { style: userTone === 'normal' ? 'grave' : userTone, pitch: 0.83, rate: 1.04 },
        alfredo: { style: userTone, pitch: 1.08, rate: 1.02 },
        camarero: { style: userTone === 'normal' ? 'grave' : userTone, pitch: 0.80, rate: 1.06 },
        callejero: { style: userTone === 'normal' ? 'grave' : userTone, pitch: 0.84, rate: 0.99 },
        narrador: { style: userTone, pitch: 0.98, rate: 1.05 },
        tamara: { style: 'femenina_sensual', pitch: 1.17, rate: 0.96 },
        chica: { style: 'femenina_sensual', pitch: 1.2, rate: 0.98 },
        bibliotecaria: { style: 'femenina_sensual', pitch: 1.12, rate: 0.95 },
        patricia: { style: 'femenina_sensual', pitch: 1.18, rate: 0.97 },
        zurine: { style: 'femenina_sensual', pitch: 1.16, rate: 0.96 },
        antonio: { style: userTone, pitch: 1.04, rate: 1.08 },
        nagore: { style: 'femenina_sensual', pitch: 1.19, rate: 0.98 },
        rupi: { style: userTone, pitch: 0.99, rate: 1.1 },
        sr_verde: { style: userTone === 'normal' ? 'grave' : userTone, pitch: 0.9, rate: 1.04 },
        mario: { style: userTone, pitch: 1.06, rate: 1.09 },
        unai_viguri: { style: userTone === 'normal' ? 'aguda' : userTone, pitch: 1.16, rate: 1.14 },
        arrael: { style: userTone === 'normal' ? 'grave' : userTone, pitch: 0.88, rate: 1.05 },
        ignacio: { style: userTone, pitch: 1.01, rate: 1.06 },
        pibol: { style: userTone, pitch: 1.08, rate: 1.12 },
        marota: { style: userTone, pitch: 1.03, rate: 1.07 },
        giulio: { style: userTone, pitch: 1.02, rate: 1.06 },
        sandra: { style: 'femenina_sensual', pitch: 1.18, rate: 0.98 },
        pasku: { style: userTone, pitch: 0.97, rate: 1.09 },
        aguirre_musico: { style: userTone === 'normal' ? 'grave' : userTone, pitch: 0.91, rate: 1.02 },
        aguirre_romo: { style: userTone, pitch: 1.04, rate: 1.1 },
        olatz: { style: 'femenina_sensual', pitch: 1.16, rate: 0.97 },
        janire: { style: 'femenina_sensual', pitch: 1.19, rate: 0.98 },
      };
      const entry = map[speaker] ?? map.boni;
      return { voiceStyle: entry.style, pitch: entry.pitch, rate: entry.rate };
    },
    []
  );

  const speakStoryNode = useCallback(
    (node: StoryNode | undefined, forceUnmute = false) => {
      if (!node || !node.text.trim()) return;
      if (isMuted && !forceUnmute) {
        setIsSceneSpeaking(false);
        return;
      }
      if (isMuted && forceUnmute) {
        setIsMuted(false);
        thrashSynth.setMuted(false);
      }

      if (shoutTimerRef.current !== null) {
        window.clearTimeout(shoutTimerRef.current);
        shoutTimerRef.current = null;
      }
      const reqId = ++speechRequestRef.current;
      const { voiceStyle, pitch, rate } = getStoryVoiceParams(node.speaker, ttsTone);

      setIsShoutingBurst(false);
      setIsSpeakingCustom(false);
      setCustomShoutText(null);
      if (!isHfMaleVoice(voiceStyle)) {
        setHfLoadingProgress(null);
      }

      const finishNodeSpeech = () => {
        if (reqId !== speechRequestRef.current) return;
        if (shoutTimerRef.current !== null) {
          window.clearTimeout(shoutTimerRef.current);
          shoutTimerRef.current = null;
        }
        setHfLoadingProgress(null);
        setIsSceneSpeaking(false);
      };

      thrashSynth.speakCustomText(node.text, {
        pitch,
        rate,
        voiceStyle,
        onLoadingProgress: (progress) => {
          if (reqId !== speechRequestRef.current) return;
          setHfLoadingProgress(progress.phase === 'ready' ? null : progress);
        },
        onAudioStart: (durationMs) => {
          if (reqId !== speechRequestRef.current) return;
          setHfLoadingProgress(null);
          setIsSceneSpeaking(true);
          if (shoutTimerRef.current !== null) window.clearTimeout(shoutTimerRef.current);
          shoutTimerRef.current = window.setTimeout(
            finishNodeSpeech,
            Math.max(2000, durationMs + 1000)
          );
        },
        onEnd: finishNodeSpeech,
      });
    },
    [getStoryVoiceParams, isMuted, ttsTone]
  );

  const handleStartGame = () => {
    thrashSynth.playClick();
    setCurrentNodeId('intro_deusto');
    setInventory(['Púa de Slayer desgastada']);
    setStats({ euforia: 20, caos: 10, torpeza: 15 });
    setActionHits(0);
    setGameState('PLAYING');
    setActiveTab('aventura');
    thrashSynth.startMusic('chill');
    speakStoryNode(STORY_NODES.intro_deusto);
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    thrashSynth.setMuted(nextMuted);
    if (nextMuted) {
      speechRequestRef.current += 1;
      if (shoutTimerRef.current !== null) {
        window.clearTimeout(shoutTimerRef.current);
        shoutTimerRef.current = null;
      }
      thrashSynth.stopSpeech();
      setHfLoadingProgress(null);
      setIsSceneSpeaking(false);
      setIsSpeakingCustom(false);
      setIsShoutingBurst(false);
      setCustomShoutText(null);
    } else if (gameState !== 'TITLE_MENU') {
      thrashSynth.startMusic(currentNode.isActionScene ? 'thrash' : 'chill');
    }
  };

    const triggerLaughBurst = useCallback(() => {
      if (laughTimerRef.current !== null) window.clearTimeout(laughTimerRef.current);
      setIsLaughingBurst(true);
      thrashSynth.playPuffLaugh();
      laughTimerRef.current = window.setTimeout(() => {
        setIsLaughingBurst(false);
      }, 1400);
    }, []);

    const getVoiceParams = useCallback(
      (tone: TtsVoiceStyle, character: VoiceCharacterId) => {
        const normalPitchByChar: Record<VoiceCharacterId, number> = {
          iker: 0.87,
          oihan: 1.07,
          boni: 0.96,
          todos: 0.98,
        };
        const pitch =
          tone === 'grave'
            ? 0.78
            : tone === 'aguda'
            ? 1.24
            : tone === 'femenina_sensual'
            ? 1.18
            : normalPitchByChar[character];
        const rate =
          tone === 'grave'
            ? 1.0
            : tone === 'femenina_sensual'
            ? 0.84
            : 1.08;
        return { pitch, rate };
      },
      []
    );

    const triggerBandShout = useCallback(
      (word: ShoutWord = 'volldepota') => {
        if (shoutTimerRef.current !== null) window.clearTimeout(shoutTimerRef.current);
        const reqId = ++speechRequestRef.current;
        const usingHf = isHfMaleVoice(ttsTone);

        setCustomShoutText(null);
        setIsSpeakingCustom(false);
        setIsSceneSpeaking(false);
        setActiveShoutWord(word);
        if (!usingHf) {
          setHfLoadingProgress(null);
        }

        const { pitch, rate } = getVoiceParams(ttsTone, selectedVoiceCharacter);
        const finishShout = () => {
          if (reqId !== speechRequestRef.current) return;
          if (shoutTimerRef.current !== null) {
            window.clearTimeout(shoutTimerRef.current);
            shoutTimerRef.current = null;
          }
          setHfLoadingProgress(null);
          setIsShoutingBurst(false);
        };

        const fallbackMs =
          word === 'eres_zorron' || word === 'comer_richelier' || word === 'calipos_rodillas'
            ? 2600
            : word === 'no_me_acerco'
            ? 2200
            : word === 'chocho_bostezando' || word === 'camino_angosto' || word === 'puta_chupa' || word === 'es_tu_hermana' || word === 'calipo' || word === 'rayas_sombra'
            ? 1950
            : word === 'eterno_hostil' || word === 'barrote_sucio' || word === 'puta_guarra' || word === 'chocho_truchazo' || word === 'meter_doblada' || word === 'estoy_hinchado' || word === 'petar_bull'
            ? 1750
            : 1250;

        thrashSynth.playBandShout(word, {
          pitch,
          rate,
          voiceStyle: ttsTone,
          onLoadingProgress: (progress) => {
            if (reqId !== speechRequestRef.current) return;
            setHfLoadingProgress(progress.phase === 'ready' ? null : progress);
          },
          onAudioStart: (durationMs) => {
            if (reqId !== speechRequestRef.current) return;
            setHfLoadingProgress(null);
            setIsShoutingBurst(true);
            if (shoutTimerRef.current !== null) window.clearTimeout(shoutTimerRef.current);
            shoutTimerRef.current = window.setTimeout(
              finishShout,
              Math.max(fallbackMs, durationMs + 600)
            );
          },
          onEnd: finishShout,
        });
        setStats((prev) => ({
          ...prev,
          euforia: Math.min(100, prev.euforia + 6),
          caos: Math.min(100, prev.caos + 5),
        }));
      },
      [getVoiceParams, selectedVoiceCharacter, ttsTone]
    );

    const handleStopCustomSpeech = useCallback(() => {
      speechRequestRef.current += 1;
      if (shoutTimerRef.current !== null) {
        window.clearTimeout(shoutTimerRef.current);
        shoutTimerRef.current = null;
      }
      if (comebackTimerRef.current !== null) {
        window.clearTimeout(comebackTimerRef.current);
        comebackTimerRef.current = null;
      }
      thrashSynth.stopSpeech();
      setHfLoadingProgress(null);
      setIsSceneSpeaking(false);
      setIsSpeakingCustom(false);
      setIsShoutingBurst(false);
      setCustomShoutText(null);
    }, []);

    const handleSpeakCustomPhrase = useCallback(
      (overrideText?: string, isAutoComeback = false) => {
        const textToSpeak = (overrideText ?? customTtsText).trim();
        if (!textToSpeak) return;

        if (isMuted) {
          setIsMuted(false);
          thrashSynth.setMuted(false);
        }
        if (shoutTimerRef.current !== null) {
          window.clearTimeout(shoutTimerRef.current);
          shoutTimerRef.current = null;
        }
        if (comebackTimerRef.current !== null) {
          window.clearTimeout(comebackTimerRef.current);
          comebackTimerRef.current = null;
        }
        const reqId = ++speechRequestRef.current;
        const usingHf = isHfMaleVoice(ttsTone);

        // Track 3 consecutive "VoldepotA" / "VolldepotA" unison shouts by all 3 members
        const normalized = textToSpeak
          .toLowerCase()
          .replace(/[¡!¿?.,;:"'\s]/g, '');
        const isPureVoldepota = !isAutoComeback && /^vol+depota$/.test(normalized);

        let shouldTriggerComeback = false;
        if (!isAutoComeback) {
          if (selectedVoiceCharacter === 'todos' && isPureVoldepota) {
            const nextStreak = voldepotaUnisonStreakRef.current + 1;
            if (nextStreak >= 3) {
              voldepotaUnisonStreakRef.current = 0;
              shouldTriggerComeback = true;
            } else {
              voldepotaUnisonStreakRef.current = nextStreak;
            }
          } else {
            voldepotaUnisonStreakRef.current = 0;
          }
        }

        setIsSceneSpeaking(false);
        setCustomShoutText(textToSpeak);
        if (!usingHf) {
          setHfLoadingProgress(null);
        }

        const { pitch: basePitch, rate: baseRate } = getVoiceParams(ttsTone, selectedVoiceCharacter);
        const moodMods: Record<
          PhraseMood,
          { pitchDelta: number; rateMult: number; hfRate: number; hfDetune: number }
        > = {
          alegre: { pitchDelta: 0.1, rateMult: 1.08, hfRate: 1.06, hfDetune: 90 },
          triste: { pitchDelta: -0.15, rateMult: 0.84, hfRate: 0.88, hfDetune: -170 },
          enfadado: { pitchDelta: -0.06, rateMult: 1.15, hfRate: 1.13, hfDetune: -80 },
          marikonson: { pitchDelta: 0.28, rateMult: 0.94, hfRate: 1.02, hfDetune: 350 },
        };
        const activeMoodKey: PhraseMood = isAutoComeback ? 'alegre' : phraseMood;
        const mood = moodMods[activeMoodKey];
        const pitch = Math.max(0.55, Math.min(1.65, basePitch + mood.pitchDelta));
        const rate = Math.max(0.65, Math.min(1.45, baseRate * mood.rateMult));

        let comebackQueued = false;
        const finishSpeech = () => {
          if (reqId !== speechRequestRef.current) return;
          if (shoutTimerRef.current !== null) {
            window.clearTimeout(shoutTimerRef.current);
            shoutTimerRef.current = null;
          }
          setHfLoadingProgress(null);
          setIsSpeakingCustom(false);
          setIsShoutingBurst(false);
          setCustomShoutText(null);

          if (shouldTriggerComeback && !comebackQueued) {
            comebackQueued = true;
            const comebackLine = 'maderglori. guat a gréit prodácsion. Guait pogüer.';
            comebackTimerRef.current = window.setTimeout(() => {
              setCustomTtsText(comebackLine);
              handleSpeakCustomPhrase(comebackLine, true);
            }, 260);
          }
        };

        const speechCallbacks = {
          onLoadingProgress: (progress: HfVoiceProgress) => {
            if (reqId !== speechRequestRef.current) return;
            setHfLoadingProgress(progress.phase === 'ready' ? null : progress);
          },
          onAudioStart: (durationMs: number) => {
            if (reqId !== speechRequestRef.current) return;
            setHfLoadingProgress(null);
            setIsSpeakingCustom(true);
            setIsShoutingBurst(true);
            if (shoutTimerRef.current !== null) window.clearTimeout(shoutTimerRef.current);
            shoutTimerRef.current = window.setTimeout(
              finishSpeech,
              Math.max(1500, durationMs + 700)
            );
          },
          onEnd: finishSpeech,
        };

        if (selectedVoiceCharacter === 'todos') {
          thrashSynth.speakUnisonText(textToSpeak, {
            voiceStyle: ttsTone,
            playbackRate: mood.hfRate,
            detuneCents: mood.hfDetune,
            moodPitchDelta: mood.pitchDelta,
            moodRateMult: mood.rateMult,
            ...speechCallbacks,
          });
        } else {
          thrashSynth.speakCustomText(textToSpeak, {
            pitch,
            rate,
            playbackRate: mood.hfRate,
            detuneCents: mood.hfDetune,
            voiceStyle: ttsTone,
            ...speechCallbacks,
          });
        }
      },
      [customTtsText, getVoiceParams, isMuted, phraseMood, selectedVoiceCharacter, ttsTone]
    );

    const showPhraseFeedback = useCallback((kind: 'stored' | 'updated' | 'deleted') => {
      if (saveFeedbackTimerRef.current !== null) {
        window.clearTimeout(saveFeedbackTimerRef.current);
      }
      setPhraseActionFeedback(kind);
      saveFeedbackTimerRef.current = window.setTimeout(() => {
        setPhraseActionFeedback(null);
      }, 1500);
    }, []);

    const handleStorePhrase = useCallback(() => {
      const trimmed = customTtsText.trim();
      if (!trimmed) return;
      thrashSynth.playClick();
      const existingMatch = savedPhrases.find(
        (p) => p.toLowerCase() === trimmed.toLowerCase()
      );
      const storedValue = existingMatch ?? trimmed;
      if (!existingMatch) {
        setSavedPhrases((prev) => [trimmed, ...prev]);
      }
      setEditingSavedPhrase(storedValue);
      setSelectedDropdownValue(`saved::${storedValue}`);
      showPhraseFeedback('stored');
    }, [customTtsText, savedPhrases, showPhraseFeedback]);

    const handleModifyPhrase = useCallback(() => {
      const trimmed = customTtsText.trim();
      if (!trimmed || !editingSavedPhrase) return;
      thrashSynth.playClick();
      setSavedPhrases((prev) => {
        const filtered = prev.filter(
          (p) => p === editingSavedPhrase || p.toLowerCase() !== trimmed.toLowerCase()
        );
        return filtered.map((p) => (p === editingSavedPhrase ? trimmed : p));
      });
      setEditingSavedPhrase(trimmed);
      setSelectedDropdownValue(`saved::${trimmed}`);
      showPhraseFeedback('updated');
    }, [customTtsText, editingSavedPhrase, showPhraseFeedback]);

    const handleCancelPhraseAction = useCallback(() => {
      thrashSynth.playClick();
      handleStopCustomSpeech();
      setEditingSavedPhrase(null);
      setSelectedDropdownValue('');
      setCustomTtsText('');
      setPhraseActionFeedback(null);
    }, [handleStopCustomSpeech]);

    const handleRemoveSavedPhrase = useCallback(
      (phraseToRemove: string) => {
        thrashSynth.playClick();
        setSavedPhrases((prev) => prev.filter((p) => p !== phraseToRemove));
        if (editingSavedPhrase === phraseToRemove) {
          setEditingSavedPhrase(null);
        }
        if (selectedDropdownValue === `saved::${phraseToRemove}`) {
          setSelectedDropdownValue('');
        }
        if (customTtsText.trim().toLowerCase() === phraseToRemove.toLowerCase()) {
          setCustomTtsText('');
        }
        showPhraseFeedback('deleted');
      },
      [customTtsText, editingSavedPhrase, selectedDropdownValue, showPhraseFeedback]
    );

    const matchingStoredPhrase =
      editingSavedPhrase ??
      savedPhrases.find((p) => p.toLowerCase() === customTtsText.trim().toLowerCase()) ??
      null;

    const handleChooseOption = (choice: DialogueChoice) => {
    thrashSynth.playClick();
    if (choice.addItem && !inventory.includes(choice.addItem)) {
      setInventory((prev) => [...prev, choice.addItem!]);
    }
    if (choice.statDelta) {
      setStats((prev) => ({
        euforia: Math.min(100, prev.euforia + (choice.statDelta?.euforia ?? 0)),
        caos: Math.min(100, prev.caos + (choice.statDelta?.caos ?? 0)),
        torpeza: Math.min(100, prev.torpeza + (choice.statDelta?.torpeza ?? 0)),
      }));
    }

    const nextNode = STORY_NODES[choice.nextNodeId];

    if (nextNode) {
      if (nextNode.actionType === 'slayer_concert') {
        thrashSynth.stopSpeech();
        setIsSceneSpeaking(false);
      } else {
        speakStoryNode(nextNode);
      }
    } else if (nextNode === undefined && choice.nextNodeId === 'biblioteca_climax') {
      triggerBandShout('volldepota');
    }

    if (choice.nextNodeId === 'bar_action_vinyl') {
      appendSystemChat(
        'walden',
        'David (Walden)',
        '¡Me acaba de llegar que habéis encontrado un vinilo de Freddie en el bar Txus! Tened cuidado con el dueño.'
      );
    } else if (choice.nextNodeId === 'callejon_fede') {
      appendSystemChat(
        'fede',
        'Fede',
        'Me acabo de cruzar con VolldepotA en el callejón con mi camiseta de Manowar. ¡Gordo como un choripán, recién operado y siempre fiel a Manowar y Stratovarius!'
      );
    } else if (choice.nextNodeId === 'metro_atrapados') {
      appendSystemChat(
        'shellok',
        'Ander (Sherlock)',
        'Tranquilos, el metro funciona hasta las 4 de la mañana y os van a abrir enseguida. (Sherlock está mintiendo otra vez).'
      );
    } else if (choice.nextNodeId === 'biblioteca_descubrimiento') {
      appendSystemChat(
        'tamara',
        'Tamara',
        'Estoy delante de "La Cripta del Metal"... chicos, esto es una biblioteca municipal clausurada.'
      );
    } else if (choice.nextNodeId === 'concierto_slayer_intro') {
      appendSystemChat(
        'pitiki',
        'Pitiki',
        '¡Brutal! ¡Tom Araya, Kerry King y Lombardo están en primera fila viendo a VolldepotA rodeados de gente de negro con nuestra camiseta!'
      );
    }

    setActionHits(0);
    setCurrentNodeId(choice.nextNodeId);
  };

  const handleSlayerConcertWin = useCallback(() => {
    const targetNodeId = currentNode.actionSuccessNodeId ?? 'concierto_slayer_victoria';
    const successNode = STORY_NODES[targetNodeId];
    thrashSynth.stopFullSong(false);
    setInventory((prev) =>
      prev.includes('Púa firmada por Slayer en primera fila')
        ? prev
        : [...prev, 'Púa firmada por Slayer en primera fila']
    );
    setStats((prev) => ({
      ...prev,
      euforia: Math.min(100, prev.euforia + 25),
      caos: Math.min(100, prev.caos + 20),
    }));
    setActionHits(0);
    setCurrentNodeId(targetNodeId);
    if (successNode) {
      speakStoryNode(successNode);
    }
    appendSystemChat(
      'tamara',
      'Tamara',
      '¡Lo habéis logrado! Slayer sigue en pie en primera fila y han alucinado con el temazo de VolldepotA.'
    );
  }, [appendSystemChat, currentNode.actionSuccessNodeId, speakStoryNode]);

  const handleActionStrike = () => {
    if (!currentNode.isActionScene) return;
    if (currentNode.actionType === 'vinyl_exorcism') {
      thrashSynth.playVinylSmash();
    } else {
      thrashSynth.playBadChord();
    }

    const target = currentNode.actionTargetHits ?? 8;
    const nextHits = actionHits + 1;
    setActionHits(nextHits);
    setStats((prev) => ({ ...prev, caos: Math.min(100, prev.caos + 3) }));

    if (nextHits >= target && currentNode.actionSuccessNodeId) {
      const successNode = STORY_NODES[currentNode.actionSuccessNodeId];
      setActionHits(0);
      setCurrentNodeId(currentNode.actionSuccessNodeId);
      if (successNode) {
        speakStoryNode(successNode);
      }
    } else if (!thrashSynth.isSnippetPlaying()) {
      thrashSynth.playRandomSongSnippet(3200);
    }
  };

  const handleSmokeLaugh = () => {
    triggerLaughBurst();
    setStats((prev) => ({ ...prev, euforia: Math.min(100, prev.euforia + 5) }));
  };

  const handleUpdateProfile = (id: BandMemberId, patch: Partial<BandProfile>) => {
    setProfiles((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
  };

  const handleUpdateAppearance = useCallback(
    (id: BandMemberId, patch: Partial<CharacterAppearance>) => {
      setMemberAppearance((prev) => ({
        ...prev,
        [id]: { ...prev[id], ...patch },
      }));
    },
    []
  );

  const handlePublishPost = (authorId: BandMemberId, text: string, tag: string) => {
    const newPost: FeedPost = {
      id: `p-${Date.now()}`,
      authorId,
      text,
      tag,
      timestamp: 'Ahora mismo',
      likes: 1,
      likedByMe: true,
      comments: [],
    };
    setPosts((prev) => [newPost, ...prev]);
  };

  const handleToggleLike = (postId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const liked = !post.likedByMe;
        return {
          ...post,
          likedByMe: liked,
          likes: post.likes + (liked ? 1 : -1),
        };
      })
    );
  };

  const handleAddComment = (postId: string, authorLabel: string, text: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        return {
          ...post,
          comments: [
            ...post.comments,
            {
              id: `c-${Date.now()}`,
              author: authorLabel,
              handle: `@${authorLabel.toLowerCase().replace(/[^a-z0-9]/g, '')}_volldepota`,
              text,
              timestamp: 'Ahora',
            },
          ],
        };
      })
    );
  };

  const handleSendChat = (text: string) => {
    const member = profiles[activeMember];
    setChatMessages((prev) => [
      ...prev,
      {
        id: `own-${Date.now()}`,
        senderId: activeMember,
        senderName: member.name,
        text,
        time: getCurrentClockTime(),
        isOwn: true,
      },
    ]);
  };

  const renderTtsWorkspace = (showLipSyncPreview: boolean) => {
    const previewMembers: BandMemberId[] =
      selectedVoiceCharacter === 'todos'
        ? ['iker', 'oihan', 'boni']
        : [selectedVoiceCharacter];

    return (
      <div
        aria-label="Texto a voz VolldepotA"
        className="bg-[#141720] border border-white/10 rounded-lg p-5 space-y-5"
      >
        {showLipSyncPreview && (
          <div className="flex flex-col gap-4 bg-[#0B0D12]/65 rounded-lg p-4 border border-white/10">
            {/* Quick Character & Unison Selector Bar + Gesture Selector */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'iker', label: 'Iker' },
                    { id: 'oihan', label: 'Oihan' },
                    { id: 'boni', label: 'Ibon (Boni)' },
                    { id: 'todos', label: 'Todos a la vez (Unísono)' },
                  ] as const
                ).map((item) => {
                  const active = selectedVoiceCharacter === item.id;
                  return (
                    <button
                      key={`cfg-voice-pick-${item.id}`}
                      type="button"
                      onClick={() => {
                        thrashSynth.playClick();
                        setSelectedVoiceCharacter(item.id);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                        active
                          ? 'bg-red-600 text-white border-red-400'
                          : 'bg-[#141720] text-zinc-300 border-white/15 hover:border-white/30'
                      }`}
                    >
                      {item.id === 'todos' && <Users className="w-3.5 h-3.5" />}
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-zinc-400 mr-1">Movimiento:</span>
                {(
                  [
                    { id: 'alternar', label: 'Alternar ambos' },
                    { id: 'fist_bump', label: 'Manos abajo' },
                    { id: 'two_fingers', label: 'Mano arriba' },
                  ] as const
                ).map((g) => {
                  const active = gestureMode === g.id;
                  return (
                    <button
                      key={`cfg-gesture-${g.id}`}
                      type="button"
                      onClick={() => {
                        thrashSynth.playClick();
                        setGestureMode(g.id);
                      }}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 text-amber-300 border-amber-400/60'
                          : 'bg-[#141720] text-zinc-400 border-white/10 hover:text-zinc-200'
                      }`}
                    >
                      {g.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                <div className="flex flex-col items-start gap-3">
                  <div className="flex flex-wrap items-end gap-3 sm:gap-4">
                    {previewMembers.map((charId) => {
                      const charData = PROTAGONIST_CAST[charId];
                      const mouthValue = isShoutingBurst
                        ? liveMouthOpen > 0.01
                          ? liveMouthOpen
                          : 0.35
                        : 0;
                      const sizeClass =
                        selectedVoiceCharacter === 'todos'
                          ? 'w-32 sm:w-44'
                          : 'w-44 sm:w-56';
                      return (
                        <div
                          key={`top-avatar-${charId}`}
                          className="flex flex-col items-center gap-1.5"
                        >
                          <div
                            className={`${sizeClass} aspect-[3/4] rounded-lg bg-[#0B0D12] border-2 overflow-hidden transition-all ${
                              isShoutingBurst
                                ? 'border-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.48)] scale-[1.02]'
                                : 'border-amber-500/35 shadow-[0_8px_22px_rgba(0,0,0,0.5)]'
                            }`}
                          >
                            <TransparentActor
                              src={charData.photoUrl}
                              alt={charData.name}
                              mouthOpen={mouthValue}
                              mouthPos={MOUTH_POSITIONS[charId]}
                              shirtId={memberAppearance[charId]?.shirtId}
                              bulgeSize={memberAppearance[charId]?.bulgeSize}
                              gestureMode={gestureMode}
                              isGesturing={isShoutingBurst}
                            />
                          </div>
                          <div className="text-center">
                            <div className="text-xs sm:text-sm font-bold text-amber-300 leading-tight">
                              {charData.name}
                            </div>
                            <div className="text-[11px] text-zinc-400 leading-tight">
                              {charData.role}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pasar a voz button placed directly underneath the characters */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleSpeakCustomPhrase()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 text-white rounded-md border border-red-400/50 shadow-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                      Pasar a voz
                    </button>

                    {(isSpeakingCustom || hfLoadingProgress !== null) && (
                      <button
                        type="button"
                        onClick={handleStopCustomSpeech}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded-md border border-white/15 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        Parar
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2 max-w-md lg:pb-14">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <Volume2 className="w-4 h-4 text-red-400" />
                    <span>
                      {selectedVoiceCharacter === 'todos'
                        ? 'Todos los personajes hablando al unísono (cada uno con su voz)'
                        : `Personaje que dice la frase: ${PROTAGONIST_CAST[selectedVoiceCharacter].name}`}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base font-medium text-white bg-[#141720] border border-white/10 rounded-md px-3.5 py-2.5">
                    “{(isShoutingBurst && customShoutText) || customTtsText.trim() || 'Escribe o elige una frase para pronunciar'}”
                  </p>
                  <p className="text-xs text-zinc-400">
                    Elige personaje o Todos a la vez, selecciona movimiento de brazos y pulsa Pasar a voz.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300 whitespace-nowrap">
            <Volume2 className="w-4 h-4 text-red-400" />
            <span>Texto a Voz</span>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSpeakCustomPhrase();
          }}
          className="flex flex-wrap items-center gap-2.5"
        >
          <select
            aria-label="Elegir frase rápida de VolldepotA"
            value={selectedDropdownValue}
            onChange={(e) => {
              const rawVal = e.target.value;
              setSelectedDropdownValue(rawVal);
              if (!rawVal) return;

              if (rawVal.startsWith('saved::')) {
                const chosen = rawVal.slice('saved::'.length);
                setCustomTtsText(chosen);
                setEditingSavedPhrase(chosen);
                handleSpeakCustomPhrase(chosen);
                return;
              }

              if (rawVal.startsWith('preset::')) {
                const chosen = rawVal.slice('preset::'.length);
                setCustomTtsText(chosen);
                const matchedSaved = savedPhrases.find((p) => p === chosen) ?? null;
                setEditingSavedPhrase(matchedSaved);
                handleSpeakCustomPhrase(chosen);
              }
            }}
            className="bg-[#0B0D12] border border-white/15 rounded px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-red-500 max-w-[230px] shrink-0 cursor-pointer"
          >
            <option value="">
              {savedPhrases.length > 0
                ? `Frases (${savedPhrases.length} almacenadas)...`
                : 'Frases de VolldepotA...'}
            </option>
            <optgroup label="Frases almacenadas">
              {savedPhrases.length > 0 ? (
                savedPhrases.map((phrase) => (
                  <option key={`saved-${phrase}`} value={`saved::${phrase}`}>
                    ★ {phrase}
                  </option>
                ))
              ) : (
                <option value="__empty_saved__" disabled>
                  Sin frases almacenadas aún
                </option>
              )}
            </optgroup>
            <optgroup label="VolldepotA">
              {VOLLDEPOTA_PHRASES.map((phrase) => (
                <option key={phrase} value={`preset::${phrase}`}>
                  {phrase}
                </option>
              ))}
            </optgroup>
          </select>

          <input
            ref={ttsInputRef}
            type="text"
            value={customTtsText}
            onChange={(e) => {
              const val = e.target.value;
              setCustomTtsText(val);
              if (editingSavedPhrase && val === editingSavedPhrase) {
                setSelectedDropdownValue(`saved::${editingSavedPhrase}`);
              } else {
                setSelectedDropdownValue('');
              }
            }}
            placeholder="Escribe cualquier frase de VolldepotA para pasarla a voz..."
            className="flex-1 min-w-[200px] bg-[#0B0D12] border border-white/15 rounded px-3 py-1.5 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
          />

          <select
            aria-label="Personaje que dice la frase"
            value={selectedVoiceCharacter}
            onChange={(e) => setSelectedVoiceCharacter(e.target.value as VoiceCharacterId)}
            className="bg-[#0B0D12] border border-amber-500/35 rounded px-2.5 py-1.5 text-xs text-amber-200 focus:outline-none focus:border-red-500 shrink-0 cursor-pointer"
          >
            <option value="boni">Dice: Ibon (Boni)</option>
            <option value="iker">Dice: Iker</option>
            <option value="oihan">Dice: Oihan</option>
            <option value="todos">Dice: Todos (banda)</option>
          </select>

          <select
            aria-label="Tono de voz"
            value={ttsTone}
            onChange={(e) => setTtsTone(e.target.value as TtsVoiceStyle)}
            className="bg-[#0B0D12] border border-white/15 rounded px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-red-500 shrink-0 cursor-pointer"
          >
            <optgroup label="Voces actuales">
              <option value="normal">Voz normal</option>
              <option value="grave">Voz grave</option>
              <option value="aguda">Voz aguda</option>
              <option value="femenina_sensual">Voz femenina sensual</option>
            </optgroup>
            <optgroup label="Voces de hombre (Hugging Face)">
              <option value="es_ES-davefx-medium">Hombre HF 1 · DaveFX (España)</option>
              <option value="es_ES-sharvard-medium">Hombre HF 2 · Sharvard (España)</option>
              <option value="es_MX-ald-medium">Hombre HF 3 · Ald (Hombre)</option>
            </optgroup>
          </select>

          <select
            aria-label="Tono de la frase"
            value={phraseMood}
            onChange={(e) => setPhraseMood(e.target.value as PhraseMood)}
            className="bg-[#0B0D12] border border-white/15 rounded px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-red-500 shrink-0 cursor-pointer"
          >
            <option value="alegre">Tono: Alegre</option>
            <option value="triste">Tono: Triste</option>
            <option value="enfadado">Tono: Enfadado</option>
            <option value="marikonson">Tono: Marikonson</option>
          </select>

          {!showLipSyncPreview && (
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded border border-red-400/40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Pasar a voz
            </button>
          )}

          <button
            type="button"
            onClick={handleStorePhrase}
            disabled={!customTtsText.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed text-amber-300 rounded border border-amber-500/30 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            {phraseActionFeedback === 'stored' ? '¡Almacenada!' : 'Almacenar frase'}
          </button>

          <button
            type="button"
            onClick={handleModifyPhrase}
            disabled={!editingSavedPhrase || !customTtsText.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed text-emerald-300 rounded border border-emerald-500/30 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            {phraseActionFeedback === 'updated' ? '¡Modificada!' : 'Modificar frase'}
          </button>

          <button
            type="button"
            onClick={handleCancelPhraseAction}
            disabled={!customTtsText && !editingSavedPhrase && !isSpeakingCustom && !hfLoadingProgress}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-200 rounded border border-white/15 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Ban className="w-3.5 h-3.5" />
            Anular
          </button>

          <button
            type="button"
            onClick={() => {
              if (matchingStoredPhrase) handleRemoveSavedPhrase(matchingStoredPhrase);
            }}
            disabled={!matchingStoredPhrase}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-red-950/70 hover:bg-red-900/80 disabled:opacity-40 disabled:cursor-not-allowed text-red-300 rounded border border-red-500/35 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {phraseActionFeedback === 'deleted' ? '¡Borrada!' : 'Borrar frase'}
          </button>

          {!showLipSyncPreview && (isSpeakingCustom || hfLoadingProgress !== null) && (
            <button
              type="button"
              onClick={handleStopCustomSpeech}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded border border-white/15 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              Parar
            </button>
          )}
        </form>

        {hfLoadingProgress && (
          <div className="text-xs text-amber-300">
            {hfLoadingProgress.phase === 'downloading'
              ? hfLoadingProgress.percent !== null && hfLoadingProgress.percent > 0
                ? `Descargando banco de voz Hugging Face (${hfLoadingProgress.percent}%)...`
                : 'Descargando banco de voz Hugging Face (solo la primera vez)...'
              : 'Sintetizando voz de hombre...'}
          </div>
        )}

        {savedPhrases.length > 0 && (
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-zinc-400 whitespace-nowrap">
              Frases almacenadas:
            </span>
            {savedPhrases.map((phrase) => {
              const isEditingThis = editingSavedPhrase === phrase;
              return (
                <div
                  key={phrase}
                  className={`inline-flex items-center rounded border overflow-hidden ${
                    isEditingThis
                      ? 'border-emerald-400 bg-emerald-950/30'
                      : 'border-amber-500/30 bg-[#0B0D12]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCustomTtsText(phrase);
                      setEditingSavedPhrase(phrase);
                      setSelectedDropdownValue(`saved::${phrase}`);
                      handleSpeakCustomPhrase(phrase);
                    }}
                    className="px-2.5 py-1 text-xs text-amber-200 hover:bg-amber-500/10 transition-colors cursor-pointer"
                  >
                    {phrase}
                  </button>
                  <button
                    type="button"
                    aria-label={`Modificar frase guardada: ${phrase}`}
                    onClick={() => {
                      thrashSynth.playClick();
                      setEditingSavedPhrase(phrase);
                      setSelectedDropdownValue(`saved::${phrase}`);
                      setCustomTtsText(phrase);
                      ttsInputRef.current?.focus();
                    }}
                    className="px-1.5 py-1 text-zinc-400 hover:text-emerald-300 hover:bg-white/5 border-l border-white/10 transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Borrar frase guardada: ${phrase}`}
                    onClick={() => handleRemoveSavedPhrase(phrase)}
                    className="px-1.5 py-1 text-zinc-400 hover:text-red-400 hover:bg-white/5 border-l border-white/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#0B0D12] text-[#F3F4F6] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="border-b border-white/10 bg-[#11141C]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('aventura')}
            className="font-display text-2xl sm:text-3xl tracking-wider text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            VOLLDEPOTA
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
            {(
              [
                { id: 'aventura', label: 'Aventura' },
                { id: 'perfiles', label: 'Perfiles' },
                { id: 'chat', label: 'Chat Grupal' },
                { id: 'finales', label: 'Finales' },
              ] as const
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    thrashSynth.playClick();
                    setActiveTab(item.id);
                  }}
                  className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-red-500 text-white'
                      : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Gear (Configuración de voces) left of Nueva partida */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                thrashSynth.playClick();
                setActiveTab((prev) => (prev === 'configuracion' ? 'aventura' : 'configuracion'));
              }}
              title="Configuración (Texto a Voz)"
              aria-label="Configuración"
              className={`p-2 rounded border transition-colors cursor-pointer shrink-0 ${
                activeTab === 'configuracion'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-zinc-800 hover:bg-zinc-700 border-white/15 text-amber-300'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleStartGame}
              className="px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Nueva partida
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'aventura' && (
          <>
            {gameState === 'TITLE_MENU' ? (
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-[#141720] border border-white/10 rounded-lg overflow-hidden">
                <div className="lg:col-span-7 relative min-h-[340px] overflow-hidden">
                  <img
                    src="/src/assets/images/deusto_volldepota_txus_1796688832427.jpg"
                    alt="Campus de Deusto con cartel de VolldepotA en el Bar Txus y carteles de Slayer, Metallica, Megadeth y Machine Head"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D12] via-black/40 to-transparent" />

                  {isShoutingBurst && (
                    <div className="pointer-events-none absolute inset-x-4 top-3 flex justify-center z-20">
                      <div className="px-4 py-1.5 rounded bg-red-700/95 border border-amber-300/70 shadow-[0_0_24px_rgba(220,38,38,0.85)]">
                        <span className="font-display text-lg sm:text-xl tracking-wider text-amber-200 drop-shadow text-center block">
                          {selectedVoiceCharacter !== 'todos'
                            ? `${PROTAGONIST_CAST[selectedVoiceCharacter].name.toUpperCase()}: ${(customShoutText ?? '¡VOLLDEPOTA!').toUpperCase()}`
                            : (customShoutText ?? '¡VOLLDEPOTA!').toUpperCase()}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Real Cutout Cast Preview in Title Hero */}
                  <div className="absolute bottom-0 inset-x-3 sm:inset-x-6 grid grid-cols-3 gap-2 items-end">
                    {(['iker', 'oihan', 'boni'] as BandMemberId[]).map((id, idx) => {
                      const member = PROTAGONIST_CAST[id];
                      const isSelected =
                        selectedVoiceCharacter === 'todos' || selectedVoiceCharacter === id;
                      const isTalkingNow = isShoutingBurst && isSelected;
                      const isSingleHeroSpeaker = isTalkingNow && selectedVoiceCharacter !== 'todos';
                      const isRestingSpotlight = !isShoutingBurst && titleFocusIdx % 3 === idx;
                      const heroShift = isSingleHeroSpeaker
                        ? id === 'iker'
                          ? 'translate-x-[35%]'
                          : id === 'boni'
                          ? '-translate-x-[35%]'
                          : ''
                        : '';
                      const mouthValue = isTalkingNow
                        ? liveMouthOpen > 0.01
                          ? liveMouthOpen
                          : 0.35
                        : 0;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setSelectedVoiceCharacter(id);
                            setTitleFocusIdx(idx);
                          }}
                          title={`Seleccionar a ${member.name} para hablar`}
                          className={`relative aspect-[3/4] flex flex-col items-center justify-end transition-all duration-300 ease-out origin-[50%_18%] cursor-pointer ${
                            isSingleHeroSpeaker
                              ? `scale-[1.42] ${heroShift} z-20`
                              : isTalkingNow
                              ? 'scale-110 z-10'
                              : isShoutingBurst
                              ? 'opacity-40 scale-90'
                              : isRestingSpotlight
                              ? 'scale-[1.05] z-10'
                              : 'opacity-85'
                          }`}
                        >
                          <TransparentActor
                            src={member.photoUrl}
                            alt={member.name}
                            mouthOpen={mouthValue}
                            mouthPos={MOUTH_POSITIONS[id]}
                            shirtId={memberAppearance[id]?.shirtId}
                            bulgeSize={memberAppearance[id]?.bulgeSize}
                            gestureMode={gestureMode}
                            isGesturing={false}
                            className={`w-full h-full object-contain object-bottom ${
                              isTalkingNow
                                ? 'drop-shadow-[0_0_20px_rgba(245,158,11,0.75)]'
                                : isRestingSpotlight
                                ? 'drop-shadow-[0_0_14px_rgba(245,158,11,0.45)]'
                                : 'drop-shadow-[0_10px_18px_rgba(0,0,0,0.9)]'
                            }`}
                          />
                          {!isSingleHeroSpeaker && (
                            <div
                              className={`absolute bottom-2 inset-x-2 rounded bg-black/80 border px-2 py-1 text-center ${
                                isRestingSpotlight
                                  ? 'border-amber-400'
                                  : 'border-white/10'
                              }`}
                            >
                              <div
                                className={`text-xs font-bold truncate ${
                                  isTalkingNow || isRestingSpotlight
                                    ? 'text-amber-300'
                                    : 'text-white'
                                }`}
                              >
                                {member.name}
                              </div>
                              <div className="text-[10px] text-amber-300/90 truncate">{member.role}</div>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {isShoutingBurst && selectedVoiceCharacter !== 'todos' && (
                    <div className="pointer-events-none absolute inset-x-4 bottom-2.5 flex justify-center z-30">
                      <div className="px-4 py-1 rounded bg-black/90 border border-amber-400/80 shadow-[0_0_20px_rgba(245,158,11,0.35)]">
                        <span className="text-xs font-bold text-amber-300">
                          {PROTAGONIST_CAST[selectedVoiceCharacter].name} · {PROTAGONIST_CAST[selectedVoiceCharacter].role}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="text-xs text-amber-400 font-medium">
                      Aventura Gráfica Realista · Deusto, Bilbao
                    </div>
                    <h1 className="font-display text-4xl sm:text-5xl text-white leading-none text-balance">
                      Viernes de Thrash en Deusto
                    </h1>
                    <p className="text-sm text-zinc-300 leading-relaxed">
                      Iker, Oihan e Ibon (Boni) forman VolldepotA: veneran a Slayer y Tom Araya, odian a Queen
                      y al punk, no saben afinar ni un acorde y han planeado ir al concierto de este viernes.
                      Entre caladas, carcajadas, vinilos de Freddie Mercury, el último metro de Bilbao
                      y una dirección sospechosa, nada puede salir bien.
                    </p>

                    <div className="pt-3 border-t border-white/10 space-y-2 text-xs text-zinc-400">
                      <div>
                        <span className="text-zinc-200 font-semibold">Escenas al compás:</span>{' '}
                        Cortes de cámara rápidos, subtítulos rítmicos, risas con audio y grito grupal de VolldepotA.
                      </div>
                      <div>
                        <span className="text-zinc-200 font-semibold">Mundo conectado:</span>{' '}
                        Perfiles editables y chat grupal con Alfredo, Walden, Sherlock, Pitiki, Tamara, Patricia y Javi (17/11).
                      </div>
                    </div>
                  </div>

                  <div className="pt-4">
                    <button
                      type="button"
                      onClick={handleStartGame}
                      className="w-full py-3.5 px-6 font-display text-xl tracking-wider uppercase bg-red-600 hover:bg-red-500 text-white rounded transition-colors cursor-pointer"
                    >
                      Empezar partida
                    </button>
                  </div>
                </div>
              </section>
            ) : (
              <div className="space-y-5">
                {/* Stage Control & Stats Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-4 bg-[#141720] border border-white/10 rounded-lg px-4 py-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-300">
                    <span className="font-semibold text-white">{currentNode.chapter}</span>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span className="font-mono-tab">Euforia {stats.euforia}%</span>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span className="font-mono-tab">Caos {stats.caos}%</span>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span className="font-mono-tab">Torpeza {stats.torpeza}%</span>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span className="font-mono-tab text-amber-300">
                      Finales {unlockedEndings.length}/{ENDINGS_CATALOG.length}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Seleccionar frase"
                      value={selectedStagePhrase}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedStagePhrase(val);
                        setCustomTtsText(val);
                      }}
                      className="bg-[#0B0D12] border border-white/15 rounded px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-red-500 max-w-[215px] shrink-0 cursor-pointer"
                    >
                      {savedPhrases.length > 0 && (
                        <optgroup label="Frases almacenadas">
                          {savedPhrases.map((phrase) => (
                            <option key={`stage-saved-${phrase}`} value={phrase}>
                              ★ {phrase}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Frases de VolldepotA">
                        {VOLLDEPOTA_PHRASES.map((phrase) => (
                          <option key={`stage-preset-${phrase}`} value={phrase}>
                            {phrase}
                          </option>
                        ))}
                      </optgroup>
                    </select>

                    <select
                      aria-label="Personaje que dice la frase"
                      value={selectedVoiceCharacter}
                      onChange={(e) => setSelectedVoiceCharacter(e.target.value as VoiceCharacterId)}
                      className="bg-[#0B0D12] border border-amber-500/35 rounded px-2.5 py-1.5 text-xs text-amber-200 focus:outline-none focus:border-red-500 shrink-0 cursor-pointer"
                    >
                      <option value="boni">Dice: Ibon (Boni)</option>
                      <option value="iker">Dice: Iker</option>
                      <option value="oihan">Dice: Oihan</option>
                      <option value="todos">Dice: Todos (banda)</option>
                    </select>

                    <select
                      aria-label="Tipo de voz"
                      value={ttsTone}
                      onChange={(e) => setTtsTone(e.target.value as TtsVoiceStyle)}
                      className="bg-[#0B0D12] border border-white/15 rounded px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-red-500 shrink-0 cursor-pointer"
                    >
                      <optgroup label="Voces actuales">
                        <option value="normal">Voz normal</option>
                        <option value="grave">Voz grave</option>
                        <option value="aguda">Voz aguda</option>
                        <option value="femenina_sensual">Voz femenina sensual</option>
                      </optgroup>
                      <optgroup label="Voces de hombre (Hugging Face)">
                        <option value="es_ES-davefx-medium">Hombre HF 1 · DaveFX (España)</option>
                        <option value="es_ES-sharvard-medium">Hombre HF 2 · Sharvard (España)</option>
                        <option value="es_MX-ald-medium">Hombre HF 3 · Ald (Hombre)</option>
                      </optgroup>
                    </select>

                    <select
                      aria-label="Tono de la frase"
                      value={phraseMood}
                      onChange={(e) => setPhraseMood(e.target.value as PhraseMood)}
                      className="bg-[#0B0D12] border border-white/15 rounded px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-red-500 shrink-0 cursor-pointer"
                    >
                      <option value="alegre">Tono: Alegre</option>
                      <option value="triste">Tono: Triste</option>
                      <option value="enfadado">Tono: Enfadado</option>
                      <option value="marikonson">Tono: Marikonson</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => handleSpeakCustomPhrase(selectedStagePhrase)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded border border-red-400/40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Pronunciar frase
                    </button>

                    {(isSpeakingCustom || hfLoadingProgress !== null) && (
                      <button
                        type="button"
                        onClick={handleStopCustomSpeech}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded border border-white/15 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        Parar
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleToggleMute}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded border border-white/10 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isMuted ? (
                        <VolumeX className="w-3.5 h-3.5 text-red-400" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                      )}
                      {isMuted ? 'Activar audio' : 'Audio activado'}
                    </button>

                    <button
                      type="button"
                      onClick={() => thrashSynth.playRandomSongSnippet()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-amber-300 rounded border border-amber-500/30 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Music className="w-3.5 h-3.5" />
                      Riff aleatorio
                    </button>
                  </div>
                </div>

                {hfLoadingProgress && (
                  <div className="bg-[#141720] border border-amber-500/30 rounded-lg px-4 py-2 text-xs text-amber-300">
                    {hfLoadingProgress.phase === 'downloading'
                      ? hfLoadingProgress.percent !== null && hfLoadingProgress.percent > 0
                        ? `Descargando banco de voz Hugging Face (${hfLoadingProgress.percent}%)...`
                        : 'Descargando banco de voz Hugging Face (solo la primera vez)...'
                      : 'Sintetizando voz de hombre...'}
                  </div>
                )}

                {/* Main 16:9 Stage or Slayer Concert Minigame */}
                {currentNode.actionType === 'slayer_concert' ? (
                  <SlayerConcertMinigame
                    locationName={currentNode.locationName}
                    timeLabel={currentNode.timeLabel}
                    targetSaves={currentNode.actionTargetHits ?? 18}
                    beatIndex={beatIndex}
                    isSnareHit={isSnareHit}
                    isMuted={isMuted}
                    onToggleMute={handleToggleMute}
                    memberAppearance={memberAppearance}
                    gestureMode={gestureMode}
                    onWin={handleSlayerConcertWin}
                  />
                ) : (
                  <RealisticStage
                    backdrop={currentNode.backdrop}
                    locationName={currentNode.locationName}
                    timeLabel={currentNode.timeLabel}
                    presentProtagonists={currentNode.presentProtagonists}
                    supportingCastLabel={currentNode.supportingCastLabel}
                    activeSpeaker={currentNode.speaker}
                    selectedVoiceCharacter={selectedVoiceCharacter}
                    onSelectVoiceCharacter={setSelectedVoiceCharacter}
                    isActionScene={Boolean(currentNode.isActionScene)}
                    actionType={currentNode.actionType}
                    smokingLaughMoment={currentNode.smokingLaughMoment}
                    isLaughingBurst={isLaughingBurst}
                    isShoutingBurst={isShoutingBurst}
                    isSceneSpeaking={isSceneSpeaking}
                    speakerDisplayTitle={currentNode.speakerTitle}
                    shoutWord={activeShoutWord}
                    customShoutText={customShoutText}
                    vinylPropPresent={currentNode.vinylPropPresent}
                    dynamicLyricLine={currentNode.dynamicLyricLine}
                    beatIndex={beatIndex}
                    isSnareHit={isSnareHit}
                    distortionEnabled={distortionEnabled}
                    actionHits={actionHits}
                    actionTargetHits={currentNode.actionTargetHits ?? 8}
                    onActionStrike={handleActionStrike}
                    onSmokeLaugh={handleSmokeLaugh}
                    memberAppearance={memberAppearance}
                    gestureMode={gestureMode}
                  />
                )}

                {/* Dialogue & Choices Panel */}
                <section className="bg-[#141720] border border-white/10 rounded-lg p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-amber-400">
                        {currentNode.speakerTitle}
                      </h2>
                      {currentNode.isEnding && currentNode.endingTitle && (
                        <div className="text-xs text-red-400 font-semibold mt-0.5">
                          {currentNode.endingTitle} · {currentNode.endingRank}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {isSceneSpeaking ? (
                        <button
                          type="button"
                          onClick={handleStopCustomSpeech}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-red-950/70 hover:bg-red-900/80 text-red-200 rounded border border-red-500/40 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Square className="w-3 h-3 fill-current" />
                          Parar voz
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => speakStoryNode(currentNode, true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-amber-300 rounded border border-amber-500/35 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          Escuchar personaje
                        </button>
                      )}
                      <div className="text-xs text-zinc-400">
                        Mochila: <span className="text-zinc-200">{inventory.join(' · ')}</span>
                      </div>
                    </div>
                  </div>

                  <p className="text-base text-zinc-100 leading-relaxed max-w-4xl">
                    {currentNode.text}
                  </p>

                  {!currentNode.isEnding ? (
                    currentNode.isActionScene ? (
                      <div className="flex items-center gap-3 text-xs text-amber-300 pt-1">
                        <Flame className="w-4 h-4 shrink-0" />
                        <span>
                          {currentNode.actionType === 'slayer_concert'
                            ? 'Minijuego de concierto activo: pulsa «¡Sostener a Slayer!», la barra Espacio o directamente a Tom, Kerry o Lombardo para evitar que caigan al suelo.'
                            : 'Escena de acción activa: usa el botón rojo dentro de la pantalla para completar la secuencia al compás del thrash.'}
                        </span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        {currentNode.choices.map((choice) => (
                          <button
                            key={choice.id}
                            type="button"
                            onClick={() => handleChooseOption(choice)}
                            className="text-left px-4 py-3 text-sm font-medium bg-[#0B0D12] hover:bg-red-950/50 text-zinc-100 border border-white/15 hover:border-red-500/60 rounded transition-colors cursor-pointer"
                          >
                            {choice.label}
                          </button>
                        ))}
                      </div>
                    )
                  ) : (
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={handleStartGame}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 text-white rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Jugar de nuevo
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('finales')}
                        className="px-4 py-2.5 text-sm font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded border border-white/10 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Ver todos los finales
                      </button>
                    </div>
                  )}
                </section>
              </div>
            )}
          </>
        )}

        {activeTab === 'perfiles' && (
          <ProfilesView
            profiles={profiles}
            posts={posts}
            activeMember={activeMember}
            memberAppearance={memberAppearance}
            onUpdateAppearance={handleUpdateAppearance}
            onSelectMember={setActiveMember}
            onUpdateProfile={handleUpdateProfile}
            onPublishPost={handlePublishPost}
            onToggleLike={handleToggleLike}
            onAddComment={handleAddComment}
          />
        )}

        {activeTab === 'chat' && (
          <GroupChatView
            messages={chatMessages}
            activeMember={activeMember}
            profiles={profiles}
            currentLocationName={currentNode.locationName}
            onSendMessage={handleSendChat}
            onIncomingReply={appendSystemChat}
          />
        )}

        {activeTab === 'finales' && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h1 className="font-display text-3xl text-white">Finales Caóticos</h1>
                <p className="text-sm text-zinc-400 mt-1">
                  Has desbloqueado {unlockedEndings.length} de {ENDINGS_CATALOG.length} finales posibles de la noche de viernes.
                </p>
              </div>
              <button
                type="button"
                onClick={handleStartGame}
                className="px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded whitespace-nowrap shrink-0 cursor-pointer"
              >
                Buscar otro final
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ENDINGS_CATALOG.map((ending) => {
                const unlocked = unlockedEndings.includes(ending.id);
                return (
                  <article
                    key={ending.id}
                    className={`p-5 rounded-lg border ${
                      unlocked
                        ? 'bg-[#141720] border-amber-500/40'
                        : 'bg-[#11141C] border-white/10 opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-base font-bold text-white">{ending.title}</h2>
                      <span
                        className={`text-xs font-medium ${
                          unlocked ? 'text-amber-400' : 'text-zinc-500'
                        }`}
                      >
                        {unlocked ? 'Desbloqueado' : 'Bloqueado'}
                      </span>
                    </div>
                    <p className="text-sm text-zinc-300 mt-2 leading-relaxed">
                      {unlocked
                        ? ending.subtitle
                        : 'Explora decisiones distintas en el bar, el metro o la biblioteca para descubrir este desenlace.'}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {activeTab === 'configuracion' && (
          <section aria-label="Configuración de Texto a Voz" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#141720] border border-amber-500/35 flex items-center justify-center shrink-0">
                  <Settings className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h1 className="font-display text-3xl text-white">Configuración</h1>
                  <p className="text-sm text-zinc-400 mt-0.5">
                    Texto a Voz, camisetas de la banda, tamaño del paquete en el pantalón y frases almacenadas.
                  </p>
                </div>
              </div>
            </div>

            {renderTtsWorkspace(true)}

            {/* Personalización de Camisetas y Pantalón */}
            <section
              aria-label="Personalizar camisetas y pantalón"
              className="bg-[#141720] border border-white/10 rounded-lg p-5 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <Shirt className="w-4 h-4 text-red-400" />
                  <h2 className="text-sm font-semibold text-amber-300">
                    Camisetas y Figura del Pantalón
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    thrashSynth.playClick();
                    setMemberAppearance(DEFAULT_CHARACTER_APPEARANCE);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded border border-white/15 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restablecer originales
                </button>
              </div>

              {/* Member selector tabs */}
              <div className="grid grid-cols-3 gap-2 p-1 bg-[#0B0D12] rounded-lg border border-white/10 max-w-md">
                {(['iker', 'oihan', 'boni'] as BandMemberId[]).map((id) => {
                  const isSelected = appearanceEditMember === id;
                  return (
                    <button
                      key={`cfg-member-${id}`}
                      type="button"
                      onClick={() => {
                        thrashSynth.playClick();
                        setAppearanceEditMember(id);
                      }}
                      className={`py-2 px-3 text-xs font-semibold rounded transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-red-600 text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {PROTAGONIST_CAST[id].name}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Full-body live figure preview */}
                <div className="lg:col-span-4 flex flex-col items-center gap-2 bg-[#0B0D12] border border-white/10 rounded-lg p-4">
                  <div className="w-52 sm:w-56 aspect-[3/4] rounded-lg overflow-hidden bg-gradient-to-b from-[#171b26] to-[#0B0D12] border border-amber-500/30">
                    <TransparentActor
                      src={PROTAGONIST_CAST[appearanceEditMember].photoUrl}
                      alt={PROTAGONIST_CAST[appearanceEditMember].name}
                      mouthPos={MOUTH_POSITIONS[appearanceEditMember]}
                      mouthOpen={0}
                      shirtId={memberAppearance[appearanceEditMember].shirtId}
                      bulgeSize={memberAppearance[appearanceEditMember].bulgeSize}
                    />
                  </div>
                  <div className="text-center">
                    <div className="text-sm font-bold text-white">
                      {PROTAGONIST_CAST[appearanceEditMember].name}
                    </div>
                    <div className="text-xs text-amber-300">
                      {SHIRT_CATALOG.find(
                        (s) => s.id === memberAppearance[appearanceEditMember].shirtId
                      )?.label}{' '}
                      · Paquete{' '}
                      {
                        BULGE_OPTIONS.find(
                          (b) => b.id === memberAppearance[appearanceEditMember].bulgeSize
                        )?.label
                      }
                    </div>
                  </div>
                </div>

                {/* Shirt & Bulge Controls */}
                <div className="lg:col-span-8 space-y-5">
                  <div className="space-y-2.5">
                    <label className="block text-xs font-semibold text-zinc-200">
                      Elige camiseta para {PROTAGONIST_CAST[appearanceEditMember].name}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                      {SHIRT_CATALOG.map((shirt) => {
                        const active =
                          memberAppearance[appearanceEditMember].shirtId === shirt.id;
                        return (
                          <button
                            key={shirt.id}
                            type="button"
                            onClick={() => {
                              thrashSynth.playClick();
                              handleUpdateAppearance(appearanceEditMember, {
                                shirtId: shirt.id as ShirtId,
                              });
                            }}
                            className={`flex flex-col items-stretch gap-1.5 p-2 rounded-lg border text-left transition-all cursor-pointer ${
                              active
                                ? 'bg-red-950/50 border-amber-400 shadow-[0_0_14px_rgba(245,158,11,0.3)]'
                                : 'bg-[#0B0D12] border-white/10 hover:border-white/30'
                            }`}
                          >
                            <ShirtPrintThumb shirt={shirt} />
                            <div>
                              <div className="text-xs font-semibold text-white leading-tight truncate">
                                {shirt.shortLabel}
                              </div>
                              <div className="text-[10px] text-zinc-400 leading-tight truncate">
                                {shirt.ownerLabel}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="bulge-size-range"
                        className="text-xs font-semibold text-zinc-200"
                      >
                        Tamaño del paquete / pene en el pantalón
                      </label>
                      <span className="text-xs font-semibold text-amber-300">
                        {
                          BULGE_OPTIONS.find(
                            (b) => b.id === memberAppearance[appearanceEditMember].bulgeSize
                          )?.label
                        }{' '}
                        ·{' '}
                        {
                          BULGE_OPTIONS.find(
                            (b) => b.id === memberAppearance[appearanceEditMember].bulgeSize
                          )?.description
                        }
                      </span>
                    </div>

                    <input
                      id="bulge-size-range"
                      type="range"
                      min={0}
                      max={4}
                      step={1}
                      value={
                        BULGE_OPTIONS.find(
                          (b) => b.id === memberAppearance[appearanceEditMember].bulgeSize
                        )?.level ?? 1
                      }
                      onChange={(e) => {
                        const idx = Number(e.target.value);
                        const opt = BULGE_OPTIONS[idx] ?? BULGE_OPTIONS[1];
                        handleUpdateAppearance(appearanceEditMember, {
                          bulgeSize: opt.id as BulgeSizeId,
                        });
                      }}
                      className="w-full accent-red-500 cursor-pointer"
                    />

                    <div className="grid grid-cols-5 gap-2">
                      {BULGE_OPTIONS.map((opt) => {
                        const active =
                          memberAppearance[appearanceEditMember].bulgeSize === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              thrashSynth.playClick();
                              handleUpdateAppearance(appearanceEditMember, {
                                bulgeSize: opt.id as BulgeSizeId,
                              });
                            }}
                            className={`py-2 px-2 text-xs rounded border transition-colors cursor-pointer ${
                              active
                                ? 'bg-red-600 text-white border-red-400 font-semibold'
                                : 'bg-[#0B0D12] text-zinc-300 border-white/15 hover:border-white/30'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </section>
        )}
      </main>
    </div>
  );
}
