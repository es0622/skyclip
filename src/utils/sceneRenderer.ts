import type {
  BeatCharacterCue,
  BeatSetting,
  CharacterCast,
  StoryboardBeat,
  SynthesizedLineAudio,
  VisualStyle,
} from '../types/skyclip';
import { buildWordMatchedSubtitleCues } from './expressionUtils';

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  beat: StoryboardBeat;
  style: VisualStyle;
  cast: CharacterCast[];
  beatElapsedSec: number;
  beatDurationSec: number;
  lineAudios: SynthesizedLineAudio[];
}

function getBeatSetting(beat: StoryboardBeat): BeatSetting {
  return beat.choreography?.setting ?? 'cafe_counter';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawEnvironment(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  setting: BeatSetting,
  style: VisualStyle,
  t: number
) {
  const isClay = style === 'clay';
  const isWatercolor = style === 'watercolor';
  const isLive = style === 'live_action';

  // Sky / Wall gradient
  const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
  if (setting === 'back_storage') {
    wallGrad.addColorStop(0, isLive ? '#EDE6D8' : '#F6EFE2');
    wallGrad.addColorStop(1, isLive ? '#D8CCB8' : '#E9DEC9');
  } else if (setting === 'cafe_sofa') {
    wallGrad.addColorStop(0, isLive ? '#E4EAEF' : '#EFF4F8');
    wallGrad.addColorStop(1, isLive ? '#CFD8E2' : '#DFEAEE');
  } else if (setting === 'cafe_exit') {
    wallGrad.addColorStop(0, isLive ? '#DCE7F3' : '#EAF2FA');
    wallGrad.addColorStop(1, isLive ? '#C8D6E5' : '#DCE7F2');
  } else {
    wallGrad.addColorStop(0, isLive ? '#E6EDE8' : '#EFF6F0');
    wallGrad.addColorStop(1, isLive ? '#D7E2DA' : '#E3ECE5');
  }
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h);

  // Watercolor subtle paper washes
  if (isWatercolor) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    const wash = ctx.createRadialGradient(w * 0.28, h * 0.25, 20, w * 0.28, h * 0.25, w * 0.5);
    wash.addColorStop(0, '#93C5FD');
    wash.addColorStop(1, 'transparent');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);

    const wash2 = ctx.createRadialGradient(w * 0.78, h * 0.35, 20, w * 0.78, h * 0.35, w * 0.45);
    wash2.addColorStop(0, '#FDE68A');
    wash2.addColorStop(1, 'transparent');
    ctx.fillStyle = wash2;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Sunlit window or ambient architecture
  const floorY = h * 0.76;
  ctx.fillStyle = isClay ? '#D8C7B2' : isLive ? '#C9B9A6' : '#E5D8C7';
  ctx.fillRect(0, floorY, w, h - floorY);

  // Floor planks
  ctx.save();
  ctx.strokeStyle = 'rgba(110, 90, 70, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 6; i++) {
    const x = (w / 6) * i;
    ctx.beginPath();
    ctx.moveTo(x, floorY);
    ctx.lineTo(x + (i - 3) * 35, h);
    ctx.stroke();
  }
  ctx.restore();

  const outlineColor = isClay ? 'rgba(85, 68, 52, 0.25)' : isLive ? 'rgba(30, 41, 59, 0.22)' : '#2C3545';
  ctx.lineWidth = isWatercolor ? 2 : isClay ? 1.5 : 3;
  ctx.strokeStyle = outlineColor;

  if (setting === 'cafe_counter' || setting === 'campus_hall' || setting === 'cozy_room') {
    // Window on left
    ctx.fillStyle = '#D9EEFF';
    drawRoundedRect(ctx, w * 0.06, h * 0.1, w * 0.26, h * 0.36, 12);
    ctx.fill();
    ctx.stroke();

    // Window crossbars
    ctx.beginPath();
    ctx.moveTo(w * 0.19, h * 0.1);
    ctx.lineTo(w * 0.19, h * 0.46);
    ctx.moveTo(w * 0.06, h * 0.28);
    ctx.lineTo(w * 0.32, h * 0.28);
    ctx.stroke();

    // Soft tree silhouettes outside
    ctx.fillStyle = '#A7C7A5';
    ctx.beginPath();
    ctx.arc(w * 0.14, h * 0.35, 36, 0, Math.PI * 2);
    ctx.arc(w * 0.24, h * 0.37, 28, 0, Math.PI * 2);
    ctx.fill();

    // Menu board on right
    ctx.fillStyle = '#36414F';
    drawRoundedRect(ctx, w * 0.65, h * 0.12, w * 0.24, h * 0.26, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F3E9D8';
    for (let row = 0; row < 4; row++) {
      ctx.fillRect(w * 0.68, h * (0.17 + row * 0.045), w * (0.14 - (row % 2) * 0.04), 5);
    }

    // Wooden counter across middle-bottom
    ctx.fillStyle = '#C99E76';
    drawRoundedRect(ctx, w * 0.08, h * 0.62, w * 0.84, h * 0.18, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#DFB892';
    ctx.fillRect(w * 0.08, h * 0.62, w * 0.84, 18);

    // Espresso machine
    ctx.fillStyle = '#E5DFD3';
    drawRoundedRect(ctx, w * 0.72, h * 0.43, w * 0.15, h * 0.19, 10);
    ctx.fill();
    ctx.stroke();

    // Rising gentle steam
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    for (let s = 0; s < 3; s++) {
      const sx = w * 0.77 + s * 16 + Math.sin(t * 2.5 + s) * 5;
      const sy = h * 0.41 - ((t * 18 + s * 12) % 36);
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  } else if (setting === 'cafe_sofa') {
    // Framed art on wall
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, w * 0.12, h * 0.14, w * 0.15, h * 0.2, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#A8C7E0';
    ctx.beginPath();
    ctx.arc(w * 0.195, h * 0.24, 34, 0, Math.PI * 2);
    ctx.fill();

    // Potted plant on right
    ctx.fillStyle = '#C77D58';
    drawRoundedRect(ctx, w * 0.82, h * 0.6, w * 0.07, h * 0.16, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6D9B74';
    ctx.beginPath();
    ctx.ellipse(w * 0.835, h * 0.54, 24, 42, -0.3, 0, Math.PI * 2);
    ctx.ellipse(w * 0.875, h * 0.54, 24, 42, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cozy sofa on left
    ctx.fillStyle = '#D9B98C';
    drawRoundedRect(ctx, w * 0.12, h * 0.49, w * 0.38, h * 0.27, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E6CA9F';
    drawRoundedRect(ctx, w * 0.15, h * 0.6, w * 0.32, h * 0.11, 12);
    ctx.fill();
    ctx.stroke();
  } else if (setting === 'back_storage') {
    // Storage shelves
    ctx.fillStyle = '#A98A6C';
    drawRoundedRect(ctx, w * 0.1, h * 0.16, w * 0.26, h * 0.6, 8);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, w * 0.68, h * 0.18, w * 0.22, h * 0.58, 8);
    ctx.fill();
    ctx.stroke();

    // Boxes and cup stacks on shelves
    ctx.fillStyle = '#E8DFCF';
    drawRoundedRect(ctx, w * 0.13, h * 0.24, 70, 50, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9BB8CD';
    drawRoundedRect(ctx, w * 0.22, h * 0.42, 85, 55, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E3C39D';
    drawRoundedRect(ctx, w * 0.71, h * 0.3, 95, 60, 6);
    ctx.fill();
    ctx.stroke();

    // Warm overhead hanging lamp glow
    ctx.save();
    const bulbGlow = ctx.createRadialGradient(w * 0.5, h * 0.15, 10, w * 0.5, h * 0.3, 360);
    bulbGlow.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
    bulbGlow.addColorStop(1, 'transparent');
    ctx.fillStyle = bulbGlow;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    ctx.fillStyle = '#4B5563';
    ctx.fillRect(w * 0.498, 0, 4, h * 0.11);
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.13, 18, Math.PI, 0);
    ctx.fill();
  } else {
    // cafe_exit / street_walk: Glass cafe front door
    ctx.fillStyle = '#CFE4F7';
    drawRoundedRect(ctx, w * 0.62, h * 0.1, w * 0.28, h * 0.66, 8);
    ctx.fill();
    ctx.stroke();

    // Door frame & handle
    ctx.strokeStyle = '#6B5847';
    ctx.lineWidth = 6;
    ctx.strokeRect(w * 0.62, h * 0.1, w * 0.28, h * 0.66);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(w * 0.65, h * 0.42, 10, 56);

    // Little wooden OPEN sign
    ctx.fillStyle = '#F7EFE2';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, w * 0.71, h * 0.27, 92, 40, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OPEN', w * 0.71 + 46, h * 0.27 + 26);

    // Subtle counter edge on far left
    ctx.fillStyle = '#C99E76';
    drawRoundedRect(ctx, w * 0.04, h * 0.64, w * 0.22, h * 0.14, 10);
    ctx.fill();
    ctx.stroke();
  }
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  char: CharacterCast,
  cue: BeatCharacterCue,
  w: number,
  h: number,
  style: VisualStyle,
  t: number,
  isSpeaking: boolean
) {
  const isClay = style === 'clay';
  const isWatercolor = style === 'watercolor';
  const isLive = style === 'live_action';

  const baseX = (cue.xPercent / 100) * w;
  let baseY = h * 0.77;

  // Pose vertical animation
  let bounceY = Math.sin(t * 3.2 + baseX * 0.01) * 3;
  if (cue.pose === 'jumping_joy') {
    bounceY = -Math.abs(Math.sin(t * 7.5)) * 34;
  } else if (cue.pose === 'sitting_couch') {
    baseY = h * 0.71;
    bounceY = Math.sin(t * 2) * 1.5;
  } else if (cue.pose === 'sighing' || cue.mood === 'exhausted') {
    bounceY = Math.sin(t * 1.8) * 5;
  }

  const cx = baseX;
  const cy = baseY + bounceY;
  const dir = cue.facing === 'right' ? 1 : -1;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = isClay ? 'rgba(60, 48, 38, 0.3)' : isLive ? 'rgba(25, 33, 45, 0.35)' : '#283244';
  ctx.lineWidth = isWatercolor ? 2.2 : isClay ? 1.5 : 3.2;

  // Shadow on floor
  ctx.fillStyle = 'rgba(30, 41, 59, 0.14)';
  ctx.beginPath();
  ctx.ellipse(cx, h * 0.79, 54, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  const scale = isLive ? 1.04 : 1;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Legs (unless sitting on sofa)
  if (cue.pose !== 'sitting_couch') {
    ctx.fillStyle = '#334155';
    drawRoundedRect(ctx, -28, -62, 22, 62, 10);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, 6, -62, 22, 62, 10);
    ctx.fill();
    ctx.stroke();
  }

  // Torso / Shirt
  ctx.fillStyle = char.shirtColor;
  drawRoundedRect(ctx, -44, -158, 88, 104, 24);
  ctx.fill();
  ctx.stroke();

  // Clay specular highlight on torso
  if (isClay) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(-16, -128, 14, 26, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Apron (consistent outfit across all beats!)
  if (char.apronColor && cue.pose !== 'tossing_apron') {
    ctx.fillStyle = char.apronColor;
    drawRoundedRect(ctx, -32, -138, 64, 86, 12);
    ctx.fill();
    ctx.stroke();
    // Apron strap lines
    ctx.beginPath();
    ctx.moveTo(-22, -156);
    ctx.lineTo(-22, -138);
    ctx.moveTo(22, -156);
    ctx.lineTo(22, -138);
    ctx.stroke();
  }

  // Arms based on pose
  ctx.fillStyle = char.shirtColor;
  if (cue.pose === 'pointing_angry') {
    // Extended pointing arm
    ctx.save();
    ctx.translate(dir * 34, -134);
    ctx.rotate(dir * -0.15);
    drawRoundedRect(ctx, 0, -11, dir * 74, 22, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = char.skinTone;
    ctx.beginPath();
    ctx.arc(dir * 78, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (cue.pose === 'holding_cup') {
    ctx.fillStyle = char.skinTone;
    drawRoundedRect(ctx, dir * 24, -116, dir * 36, 18, 9);
    ctx.fill();
    ctx.stroke();
    // Ceramic latte cup
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, dir * 48, -136, 28, 26, 6);
    ctx.fill();
    ctx.stroke();
  } else if (cue.pose === 'holding_mop') {
    // Mop handle & head
    ctx.strokeStyle = '#9C7A54';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-52, -170);
    ctx.lineTo(-64, 0);
    ctx.stroke();
    ctx.fillStyle = '#CBD5E1';
    drawRoundedRect(ctx, -84, -12, 42, 16, 6);
    ctx.fill();
    ctx.strokeStyle = '#283244';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Trash bag on other hand
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.ellipse(54, -42, 24, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (cue.pose === 'sitting_couch') {
    // Holding phone
    ctx.fillStyle = char.skinTone;
    drawRoundedRect(ctx, dir * 22, -118, dir * 34, 16, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    drawRoundedRect(ctx, dir * 50, -138, 16, 28, 4);
    ctx.fill();
  } else if (cue.pose === 'jumping_joy') {
    // Hands raised near mouth / holding ticket
    ctx.fillStyle = char.skinTone;
    ctx.beginPath();
    ctx.arc(-36, -158, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Ticket in right hand
    ctx.fillStyle = '#FEF3C7';
    drawRoundedRect(ctx, 28, -162, 34, 24, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D97706';
    ctx.fillRect(34, -154, 22, 4);
  } else if (cue.pose === 'frozen_shock') {
    // Holding lottery ticket looking down in shock
    ctx.fillStyle = char.skinTone;
    drawRoundedRect(ctx, dir * 20, -118, dir * 38, 16, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF3C7';
    drawRoundedRect(ctx, dir * 48, -132, 30, 22, 3);
    ctx.fill();
    ctx.stroke();
  }

  // Head
  const headY = -204;
  ctx.fillStyle = char.skinTone;
  ctx.beginPath();
  ctx.arc(0, headY, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair back / top
  ctx.fillStyle = char.hairColor;
  if (char.hairStyle === 'bob') {
    ctx.beginPath();
    ctx.arc(0, headY - 6, 48, Math.PI * 0.88, Math.PI * 2.12);
    ctx.lineTo(48, headY + 34);
    ctx.quadraticCurveTo(32, headY + 42, 24, headY + 26);
    ctx.lineTo(24, headY - 12);
    ctx.lineTo(-24, headY - 12);
    ctx.lineTo(-24, headY + 26);
    ctx.quadraticCurveTo(-32, headY + 42, -48, headY + 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, headY - 12, 46, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(18, headY - 22, 0, headY - 16);
    ctx.quadraticCurveTo(-18, headY - 22, -46, headY - 12);
    ctx.fill();
    ctx.stroke();
  }

  // Eyes (blinking cycle)
  const isBlinking = Math.sin(t * 1.9 + baseX) > 0.96;
  const eyeOffsetX = dir * 8;
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 3;

  if (isBlinking || cue.mood === 'exhausted') {
    ctx.beginPath();
    ctx.moveTo(-16 + eyeOffsetX, headY);
    ctx.lineTo(-6 + eyeOffsetX, headY + (cue.mood === 'exhausted' ? 3 : 0));
    ctx.moveTo(6 + eyeOffsetX, headY);
    ctx.lineTo(16 + eyeOffsetX, headY + (cue.mood === 'exhausted' ? 3 : 0));
    ctx.stroke();
  } else if (cue.mood === 'ecstatic') {
    // Bright wide excited eyes
    ctx.beginPath();
    ctx.arc(-11 + eyeOffsetX, headY - 2, 5.5, 0, Math.PI * 2);
    ctx.arc(11 + eyeOffsetX, headY - 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-12 + eyeOffsetX, headY - 4, 2, 0, Math.PI * 2);
    ctx.arc(10 + eyeOffsetX, headY - 4, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(-11 + eyeOffsetX, headY - 1, 4, 0, Math.PI * 2);
    ctx.arc(11 + eyeOffsetX, headY - 1, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyebrows based on mood
  ctx.beginPath();
  if (cue.mood === 'annoyed') {
    ctx.moveTo(-19 + eyeOffsetX, headY - 14);
    ctx.lineTo(-5 + eyeOffsetX, headY - 9);
    ctx.moveTo(19 + eyeOffsetX, headY - 14);
    ctx.lineTo(5 + eyeOffsetX, headY - 9);
  } else if (cue.mood === 'mortified' || cue.mood === 'exhausted') {
    ctx.moveTo(-19 + eyeOffsetX, headY - 9);
    ctx.lineTo(-6 + eyeOffsetX, headY - 14);
    ctx.moveTo(19 + eyeOffsetX, headY - 9);
    ctx.lineTo(6 + eyeOffsetX, headY - 14);
  } else {
    ctx.moveTo(-18 + eyeOffsetX, headY - 12);
    ctx.lineTo(-6 + eyeOffsetX, headY - 12);
    ctx.moveTo(6 + eyeOffsetX, headY - 12);
    ctx.lineTo(18 + eyeOffsetX, headY - 12);
  }
  ctx.stroke();

  // Glasses
  if (char.glasses) {
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.4;
    drawRoundedRect(ctx, -22 + eyeOffsetX, headY - 9, 19, 15, 4);
    ctx.stroke();
    drawRoundedRect(ctx, 3 + eyeOffsetX, headY - 9, 19, 15, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3 + eyeOffsetX, headY - 2);
    ctx.lineTo(3 + eyeOffsetX, headY - 2);
    ctx.stroke();
  }

  // Cheek blush for friendly / mortified mood
  if (cue.mood === 'forced_smile' || cue.mood === 'ecstatic' || cue.mood === 'mortified') {
    ctx.fillStyle = cue.mood === 'mortified' ? 'rgba(96, 165, 250, 0.35)' : 'rgba(248, 113, 113, 0.25)';
    ctx.beginPath();
    ctx.ellipse(-20 + eyeOffsetX, headY + 11, 7, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(20 + eyeOffsetX, headY + 11, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mortified sweat drop
  if (cue.mood === 'mortified') {
    ctx.fillStyle = '#60A5FA';
    ctx.beginPath();
    ctx.moveTo(32, headY - 22);
    ctx.quadraticCurveTo(38, headY - 10, 32, headY - 6);
    ctx.quadraticCurveTo(26, headY - 10, 32, headY - 22);
    ctx.fill();
  }

  // Lip-synced mouth
  ctx.strokeStyle = '#1E293B';
  ctx.fillStyle = '#B91C1C';
  const mouthY = headY + 18;
  const mouthX = eyeOffsetX;
  if (isSpeaking) {
    const openAmount = 4 + Math.abs(Math.sin(t * 16)) * 8;
    ctx.beginPath();
    ctx.ellipse(mouthX, mouthY, 8, openAmount, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (cue.mood === 'forced_smile' || cue.mood === 'ecstatic') {
    ctx.beginPath();
    ctx.arc(mouthX, mouthY - 3, 9, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (cue.mood === 'mortified' || cue.mood === 'exhausted') {
    ctx.beginPath();
    ctx.moveTo(mouthX - 8, mouthY + 2);
    ctx.quadraticCurveTo(mouthX, mouthY - 3, mouthX + 8, mouthY + 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(mouthX - 8, mouthY);
    ctx.lineTo(mouthX + 8, mouthY);
    ctx.stroke();
  }

  // Name badge quietly above character (subtle editorial label)
  ctx.fillStyle = 'rgba(26, 36, 51, 0.72)';
  ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(char.name, 0, -264);

  ctx.restore();
}

function drawBeatProps(
  ctx: CanvasRenderingContext2D,
  beat: StoryboardBeat,
  w: number,
  h: number,
  t: number
) {
  const prop = beat.choreography?.prop;
  if (prop === 'latte_cup') {
    // Slamming / sitting latte cup on counter
    const cupX = w * 0.48;
    const cupY = h * 0.59;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#283244';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, cupX - 18, cupY - 22, 36, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#A67C52';
    ctx.fillRect(cupX - 14, cupY - 20, 28, 6);
    ctx.restore();
  } else if (prop === 'apron_drop') {
    // Dropped cream apron on the floor in beat 4
    ctx.save();
    ctx.fillStyle = '#F5EFE6';
    ctx.strokeStyle = '#283244';
    ctx.lineWidth = 2.5;
    const apronY = t < 2.5 ? h * 0.65 + Math.sin(t * 2) * 18 : h * 0.77;
    ctx.translate(w * 0.5, apronY);
    ctx.rotate(t < 2.5 ? 0.3 : 0.12);
    drawRoundedRect(ctx, -28, -14, 56, 30, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (prop === 'lottery_ticket') {
    // Subtle celebratory sparkles in Turn beat
    ctx.save();
    ctx.fillStyle = '#F59E0B';
    for (let i = 0; i < 4; i++) {
      const angle = t * 2 + i * 1.57;
      const sx = w * 0.5 + Math.cos(angle) * 115;
      const sy = h * 0.36 + Math.sin(angle * 1.3) * 45;
      ctx.beginPath();
      ctx.arc(sx, sy, 4 + Math.sin(t * 6 + i) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function wrapKoreanSubtitleLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  if (ctx.measureText(cleaned).width <= maxWidth) {
    return [cleaned];
  }

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length <= 1) {
    // Fallback split near middle if there are no spaces
    const mid = Math.ceil(cleaned.length / 2);
    return [cleaned.slice(0, mid), cleaned.slice(mid)];
  }

  let bestIdx = Math.ceil(words.length / 2);
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const l1 = words.slice(0, i).join(' ');
    const l2 = words.slice(i).join(' ');
    const w1 = ctx.measureText(l1).width;
    const w2 = ctx.measureText(l2).width;
    const diff = Math.abs(w1 - w2);
    if (w1 <= maxWidth && w2 <= maxWidth && diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }

  return [words.slice(0, bestIdx).join(' '), words.slice(bestIdx).join(' ')];
}

function drawBurnedInSubtitles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  line1: string,
  line2?: string,
  koreanText?: string
) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const koFont = '600 24px "Noto Sans KR", "Plus Jakarta Sans", sans-serif';
  const enFont = '700 32px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';

  ctx.font = koFont;
  const koLines = koreanText?.trim()
    ? wrapKoreanSubtitleLines(ctx, koreanText, w - 120).slice(0, 2)
    : [];

  // Bottom cinema scrim for guaranteed contrast on all styles
  const scrimTop = koLines.length > 0 ? h * 0.66 : h * 0.72;
  const scrim = ctx.createLinearGradient(0, scrimTop, 0, h);
  scrim.addColorStop(0, 'rgba(15, 23, 42, 0)');
  scrim.addColorStop(1, 'rgba(15, 23, 42, 0.78)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, scrimTop, w, h - scrimTop);

  let yEn1: number;
  let yEn2: number | null = null;
  let yKoStart = h - 38;

  if (koLines.length === 0) {
    yEn1 = line2 ? h - 84 : h - 54;
    yEn2 = line2 ? h - 42 : null;
  } else if (koLines.length === 1) {
    yKoStart = h - 36;
    yEn1 = line2 ? h - 116 : h - 78;
    yEn2 = line2 ? h - 76 : null;
  } else {
    yKoStart = h - 62;
    yEn1 = line2 ? h - 142 : h - 104;
    yEn2 = line2 ? h - 102 : null;
  }

  const renderEnglishLine = (txt: string, y: number) => {
    ctx.font = enFont;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(10, 15, 28, 0.92)';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    ctx.strokeText(txt, w / 2, y);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(txt, w / 2, y);
  };

  const renderKoreanLine = (txt: string, y: number) => {
    ctx.font = koFont;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(10, 15, 28, 0.95)';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;
    ctx.strokeText(txt, w / 2, y);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = '#FEF08A';
    ctx.fillText(txt, w / 2, y);
  };

  renderEnglishLine(line1, yEn1);
  if (line2 && yEn2 !== null) {
    renderEnglishLine(line2, yEn2);
  }
  koLines.forEach((koLine, idx) => {
    renderKoreanLine(koLine, yKoStart + idx * 30);
  });

  ctx.restore();
}

export function renderSkyClipFrame({
  ctx,
  width,
  height,
  beat,
  style,
  cast,
  beatElapsedSec,
  beatDurationSec,
  lineAudios,
}: RenderFrameParams) {
  // Clay style uses tactile 10fps stop-motion stepping
  const animT =
    style === 'clay' ? Math.floor(beatElapsedSec * 10) / 10 : beatElapsedSec;

  const progress = Math.min(1, Math.max(0, animT / Math.max(1, beatDurationSec)));

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Camera motion transform
  const cam = beat.choreography?.camera ?? 'static_gentle';
  let zoom = 1;
  let panX = 0;
  if (cam === 'slow_push') {
    zoom = 1 + progress * 0.05;
  } else if (cam === 'dramatic_zoom') {
    zoom = 1 + progress * 0.09;
  } else if (cam === 'pull_back') {
    zoom = 1.07 - progress * 0.07;
  } else if (cam === 'pan_right') {
    panX = -18 + progress * 36;
  }

  ctx.translate(width / 2 + panX, height / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-width / 2, -height / 2);

  // 1. Environment
  drawEnvironment(ctx, width, height, getBeatSetting(beat), style, animT);

  // 2. Active speaking line & subtitle cue
  const activeAudio = lineAudios.find(
    (la) => beatElapsedSec >= la.startSecInBeat && beatElapsedSec <= la.endSecInBeat
  );

  // 3. Draw all characters in beat choreography with consistent cast colors & outfits
  const cues = beat.choreography?.characterCues ?? [];
  for (const cue of cues) {
    const matchedChar =
      cast.find((c) => c.name.toLowerCase() === cue.name.toLowerCase()) ?? cast[0];
    if (!matchedChar) continue;
    const isSpeaking =
      Boolean(activeAudio) &&
      activeAudio!.speaker.toLowerCase() === matchedChar.name.toLowerCase();
    drawCharacter(ctx, matchedChar, cue, width, height, style, animT, isSpeaking);
  }

  // 4. Props
  drawBeatProps(ctx, beat, width, height, animT);

  ctx.restore();

  // 5. Style post-processing pass (live-action vignette / watercolor border)
  if (style === 'live_action') {
    ctx.save();
    const vignette = ctx.createRadialGradient(
      width / 2,
      height / 2,
      width * 0.3,
      width / 2,
      height / 2,
      width * 0.65
    );
    vignette.addColorStop(0, 'transparent');
    vignette.addColorStop(1, 'rgba(15, 23, 42, 0.28)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 6. Burned-in 2-layer Subtitles (English white bold + Korean light yellow below)
  if (activeAudio) {
    const cues = buildWordMatchedSubtitleCues(
      activeAudio.text,
      activeAudio.startSecInBeat,
      activeAudio.endSecInBeat
    );
    const activeCue =
      cues.find(
        (c) => beatElapsedSec >= c.startSec && beatElapsedSec <= c.endSec
      ) ?? cues[cues.length - 1];

    const koreanText = (
      activeAudio.koreanText ??
      beat.lines.find((l) => l.id === activeAudio.lineId)?.koreanText ??
      ''
    ).trim();

    if (activeCue) {
      drawBurnedInSubtitles(
        ctx,
        width,
        height,
        activeCue.line1,
        activeCue.line2,
        koreanText
      );
    }
  }
}
