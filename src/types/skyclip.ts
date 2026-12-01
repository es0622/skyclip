export type VisualStyle = '2d_animation' | 'clay' | 'watercolor' | 'live_action';

export type ScreenStep = 'input' | 'scene' | 'storyboard' | 'video' | 'final';

export interface ExpressionItem {
  id: string;
  expression: string;
  koreanMeaning: string;
  movie: string;
}

export type HairStyle = 'bob' | 'short' | 'parted' | 'ponytail' | 'curly';
export type VoicePreset = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';

export interface CharacterCast {
  id: string;
  name: string;
  role: string;
  outfitDescription: string;
  shirtColor: string;
  apronColor?: string;
  hairColor: string;
  skinTone: string;
  hairStyle: HairStyle;
  glasses?: boolean;
  voiceName: VoicePreset;
}

export interface SceneConfig {
  place: string;
  situation: string;
  style: VisualStyle;
  characters: CharacterCast[];
  scriptAuthor: string;
}

export interface DialogueLine {
  id: string;
  speaker: string;
  stageDirection?: string;
  text: string;
  koreanText: string;
  emotionStyle: string;
  speed?: number;
}

export type BeatSetting =
  | 'cafe_counter'
  | 'cafe_sofa'
  | 'back_storage'
  | 'cafe_exit'
  | 'campus_hall'
  | 'street_walk'
  | 'cozy_room';

export type CameraMotion = 'static_gentle' | 'slow_push' | 'pan_right' | 'dramatic_zoom' | 'pull_back';

export type CharacterPose =
  | 'standing_calm'
  | 'pointing_angry'
  | 'holding_cup'
  | 'holding_mop'
  | 'sitting_couch'
  | 'jumping_joy'
  | 'tossing_apron'
  | 'frozen_shock'
  | 'sighing';

export type FacialMood = 'neutral' | 'annoyed' | 'forced_smile' | 'exhausted' | 'ecstatic' | 'mortified' | 'smug';

export interface BeatCharacterCue {
  name: string;
  xPercent: number; // 18 to 82
  facing: 'left' | 'right';
  pose: CharacterPose;
  mood: FacialMood;
}

export interface BeatChoreography {
  setting: BeatSetting;
  camera: CameraMotion;
  prop: 'latte_cup' | 'mop_bucket' | 'lottery_ticket' | 'apron_drop' | 'coffee_menu' | 'none';
  ambientColor: string;
  characterCues: BeatCharacterCue[];
}

export interface StoryboardBeat {
  id: string;
  beatNumber: 1 | 2 | 3 | 4;
  label: 'Hook' | 'Problem' | 'Turn' | 'Close';
  startSec: number;
  endSec: number;
  sceneDescription: string;
  lines: DialogueLine[];
  usedExpressions: string[];
  sourceMovies: string[];
  choreography: BeatChoreography;
}

export interface SynthesizedLineAudio {
  lineId: string;
  speaker: string;
  text: string;
  koreanText?: string;
  audioBase64: string;
  mimeType: string;
  durationSec: number;
  startSecInBeat: number;
  endSecInBeat: number;
  speed?: number;
}

export interface GeneratedBeatClip {
  beatId: string;
  beatNumber: 1 | 2 | 3 | 4;
  status: 'idle' | 'generating' | 'ready' | 'error';
  errorMessage?: string;
  lineAudios: SynthesizedLineAudio[];
}
