export type AppTab = 'aventura' | 'perfiles' | 'chat' | 'finales' | 'configuracion';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'ENDING';

export type BandMemberId = 'iker' | 'oihan' | 'boni';

export type ShirtId =
  | 'pantera'
  | 'death'
  | 'dark_tranquillity'
  | 'volldepota_logo'
  | 'volldepota_emblema';

export type BulgeSizeId = 'discreto' | 'normal' | 'grande' | 'enorme' | 'brutal';

export type SpeechGestureMode = 'fist_bump' | 'two_fingers' | 'alternar';

export interface CharacterAppearance {
  shirtId: ShirtId;
  bulgeSize: BulgeSizeId;
}

export type CastMemberId =
  | BandMemberId
  | 'alfredo'
  | 'walden'
  | 'shellok'
  | 'pitiki'
  | 'tamara'
  | 'patricia'
  | 'javi'
  | 'fede'
  | 'iban'
  | 'narrador'
  | 'callejero'
  | 'camarero'
  | 'chica'
  | 'bibliotecaria'
  | 'zurine'
  | 'antonio'
  | 'nagore'
  | 'rupi'
  | 'sr_verde'
  | 'mario'
  | 'unai_viguri'
  | 'arrael'
  | 'ignacio'
  | 'pibol'
  | 'marota'
  | 'giulio'
  | 'sandra'
  | 'pasku'
  | 'aguirre_musico'
  | 'aguirre_romo'
  | 'olatz'
  | 'janire';

export type SceneBackdropId =
  | 'campus_deusto'
  | 'bar_yunque'
  | 'callejon_bilbao'
  | 'metro_bilbao'
  | 'biblioteca_clausurada'
  | 'concierto_slayer';

export type CameraMode =
  | 'WIDE'
  | 'ZOOM_IKER'
  | 'CLOSE_OIHAN'
  | 'CLOSE_BONI'
  | 'DUTCH_TILT'
  | 'CRASH_ZOOM';

export type ActionModeType =
  | 'none'
  | 'vinyl_exorcism'
  | 'metro_riff'
  | 'library_chaos'
  | 'slayer_concert';

export interface DialogueChoice {
  id: string;
  label: string;
  nextNodeId: string;
  addItem?: string;
  smokingLaughMoment?: boolean;
  statDelta?: {
    euforia?: number;
    caos?: number;
    torpeza?: number;
  };
}

export interface StoryNode {
  id: string;
  chapter: string;
  timeLabel: string;
  locationName: string;
  backdrop: SceneBackdropId;
  speaker: CastMemberId;
  speakerTitle: string;
  text: string;
  dynamicLyricLine?: string;
  isActionScene?: boolean;
  actionType?: ActionModeType;
  actionTargetHits?: number;
  actionSuccessNodeId?: string;
  smokingLaughMoment?: boolean;
  vinylPropPresent?: boolean;
  presentProtagonists: BandMemberId[];
  supportingCastLabel?: string;
  choices: DialogueChoice[];
  isEnding?: boolean;
  endingId?: string;
  endingTitle?: string;
  endingRank?: string;
}

export interface BandProfile {
  id: BandMemberId;
  name: string;
  nickname: string;
  avatarUrl: string;
  instrument: string;
  bio: string;
  favoriteSlayerAlbum: string;
  currentMood: string;
  accentColor: 'crimson' | 'amber' | 'emerald' | 'slate';
  skillClaim: string;
  realityCheck: string;
}

export interface FeedComment {
  id: string;
  author: string;
  handle: string;
  text: string;
  timestamp: string;
}

export interface FeedPost {
  id: string;
  authorId: BandMemberId;
  text: string;
  tag: string;
  timestamp: string;
  likes: number;
  likedByMe?: boolean;
  comments: FeedComment[];
}

export interface ChatParticipant {
  id: CastMemberId;
  name: string;
  role: string;
  statusPool: string[];
}

export interface ChatMessage {
  id: string;
  senderId: CastMemberId;
  senderName: string;
  text: string;
  time: string;
  isOwn?: boolean;
}
