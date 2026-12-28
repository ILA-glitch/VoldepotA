import type {
  BandMemberId,
  BulgeSizeId,
  CharacterAppearance,
  ShirtId,
} from '../types/game';

export interface ShirtOption {
  id: ShirtId;
  label: string;
  shortLabel: string;
  ownerLabel: string;
  sourceUrl: string;
  crop: { x: number; y: number; w: number; h: number };
}

export interface BulgeOption {
  id: BulgeSizeId;
  label: string;
  description: string;
  level: number;
}

export const MEMBER_PHOTO_URLS: Record<BandMemberId, string> = {
  iker: '/src/assets/images/iker_musculado_1796687101467.jpg',
  oihan: '/src/assets/images/oihan_musculado_1796687101436.jpg',
  boni: '/src/assets/images/boni_musculado_1796687101930.jpg',
};

export const PHOTO_URL_TO_MEMBER: Record<string, BandMemberId> = {
  [MEMBER_PHOTO_URLS.iker]: 'iker',
  [MEMBER_PHOTO_URLS.oihan]: 'oihan',
  [MEMBER_PHOTO_URLS.boni]: 'boni',
};

export const SHIRT_CATALOG: ShirtOption[] = [
  {
    id: 'pantera',
    label: 'Camiseta Pantera',
    shortLabel: 'Pantera',
    ownerLabel: 'Original de Iker',
    sourceUrl: MEMBER_PHOTO_URLS.iker,
    crop: { x: 0.382, y: 0.218, w: 0.245, h: 0.095 },
  },
  {
    id: 'death',
    label: 'Camiseta Death',
    shortLabel: 'Death',
    ownerLabel: 'Original de Oihan',
    sourceUrl: MEMBER_PHOTO_URLS.oihan,
    crop: { x: 0.392, y: 0.202, w: 0.200, h: 0.155 },
  },
  {
    id: 'dark_tranquillity',
    label: 'Camiseta Dark Tranquillity',
    shortLabel: 'Dark Tranquillity',
    ownerLabel: 'Original de Ibon',
    sourceUrl: MEMBER_PHOTO_URLS.boni,
    crop: { x: 0.392, y: 0.236, w: 0.196, h: 0.212 },
  },
  {
    id: 'volldepota_logo',
    label: 'Camiseta VolldepotA Letras',
    shortLabel: 'VolldepotA Letras',
    ownerLabel: 'Nueva · Logo acero',
    sourceUrl: '/assets/aistudio/Screenshot_2026-12-08-10-36-25-369_com.android.chrome-edit_8eb9a15b.jpg',
    crop: { x: 0.03, y: 0.04, w: 0.94, h: 0.92 },
  },
  {
    id: 'volldepota_emblema',
    label: 'Camiseta VolldepotA Emblema',
    shortLabel: 'VolldepotA Emblema',
    ownerLabel: 'Nueva · Emblema V/A',
    sourceUrl: '/assets/aistudio/Screenshot_2026-12-08-10-36-00-599_com.android.chrome-edit_c527ce31.jpg',
    crop: { x: 0.05, y: 0.02, w: 0.90, h: 0.96 },
  },
];

export const SHIRT_MAP: Record<ShirtId, ShirtOption> = SHIRT_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ShirtId, ShirtOption>
);

export const BULGE_OPTIONS: BulgeOption[] = [
  { id: 'discreto', label: 'Discreto', description: 'Perfil recogido', level: 0 },
  { id: 'normal', label: 'Normal', description: 'Original del pantalón', level: 1 },
  { id: 'grande', label: 'Grande', description: 'Marca paquete', level: 2 },
  { id: 'enorme', label: 'Enorme', description: 'Modo thrash pesado', level: 3 },
  { id: 'brutal', label: 'Brutal', description: 'Escandaloso en el Bar Txus', level: 4 },
];

export const DEFAULT_SHIRT_BY_MEMBER: Record<BandMemberId, ShirtId> = {
  iker: 'pantera',
  oihan: 'death',
  boni: 'dark_tranquillity',
};

export const DEFAULT_CHARACTER_APPEARANCE: Record<BandMemberId, CharacterAppearance> = {
  iker: { shirtId: 'pantera', bulgeSize: 'normal' },
  oihan: { shirtId: 'death', bulgeSize: 'normal' },
  boni: { shirtId: 'dark_tranquillity', bulgeSize: 'normal' },
};

export interface ActorBodyCalibration {
  eraseBox: { x: number; y: number; w: number; h: number };
  placeBox: { cx: number; cy: number; maxW: number; maxH: number };
  fabricSampleBox: { x: number; y: number; w: number; h: number };
  crotchBox: { cx: number; cy: number; rx: number; ry: number };
  leftArmCut: { xMax: number; yMin: number };
  rightArmCut: { xMin: number; yMin: number };
  skinTone: { light: string; mid: string; shadow: string };
}

export const ACTOR_BODY_CALIBRATION: Record<BandMemberId, ActorBodyCalibration> = {
  iker: {
    eraseBox: { x: 0.368, y: 0.205, w: 0.272, h: 0.185 },
    placeBox: { cx: 0.503, cy: 0.275, maxW: 0.245, maxH: 0.165 },
    fabricSampleBox: { x: 0.43, y: 0.405, w: 0.14, h: 0.05 },
    crotchBox: { cx: 0.505, cy: 0.562, rx: 0.052, ry: 0.068 },
    leftArmCut: { xMax: 0.348, yMin: 0.305 },
    rightArmCut: { xMin: 0.652, yMin: 0.305 },
    skinTone: { light: '#e8baa0', mid: '#cf9b7e', shadow: '#9c6b52' },
  },
  oihan: {
    eraseBox: { x: 0.378, y: 0.204, w: 0.228, h: 0.178 },
    placeBox: { cx: 0.492, cy: 0.278, maxW: 0.22, maxH: 0.172 },
    fabricSampleBox: { x: 0.43, y: 0.39, w: 0.12, h: 0.045 },
    crotchBox: { cx: 0.494, cy: 0.526, rx: 0.052, ry: 0.068 },
    leftArmCut: { xMax: 0.358, yMin: 0.295 },
    rightArmCut: { xMin: 0.642, yMin: 0.295 },
    skinTone: { light: '#e4b79e', mid: '#c9977b', shadow: '#94664d' },
  },
  boni: {
    eraseBox: { x: 0.374, y: 0.222, w: 0.246, h: 0.236 },
    placeBox: { cx: 0.495, cy: 0.295, maxW: 0.235, maxH: 0.186 },
    fabricSampleBox: { x: 0.43, y: 0.422, w: 0.13, h: 0.025 },
    crotchBox: { cx: 0.496, cy: 0.526, rx: 0.052, ry: 0.068 },
    leftArmCut: { xMax: 0.358, yMin: 0.295 },
    rightArmCut: { xMin: 0.638, yMin: 0.295 },
    skinTone: { light: '#deb095', mid: '#c29073', shadow: '#8c5e46' },
  },
};
