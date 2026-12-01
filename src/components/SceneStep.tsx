import React, { useState } from 'react';
import { ArrowLeft, Check, Film, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { STYLE_OPTIONS } from '../data/sampleStory';
import type { CharacterCast, HairStyle, SceneConfig, VoicePreset } from '../types/skyclip';

interface SceneStepProps {
  sceneConfig: SceneConfig;
  isGenerating: boolean;
  generationError: string | null;
  onChange: (next: SceneConfig) => void;
  onBack: () => void;
  onGenerateStoryboard: () => void;
  onUseCurrentStoryboard: () => void;
}

const SHIRT_PALETTE = [
  { hex: '#8FBCE6', name: 'Sky Blue' },
  { hex: '#6B7F6E', name: 'Calm Sage' },
  { hex: '#4A5568', name: 'Slate Gray' },
  { hex: '#D99B82', name: 'Warm Clay' },
  { hex: '#9B8FB8', name: 'Soft Lavender' },
];

const VOICE_OPTIONS: Array<{ value: VoicePreset; label: string }> = [
  { value: 'Kore', label: 'Kore (Clear Female)' },
  { value: 'Zephyr', label: 'Zephyr (Warm Youth)' },
  { value: 'Puck', label: 'Puck (Bright Energetic)' },
  { value: 'Charon', label: 'Charon (Calm Deep)' },
  { value: 'Fenrir', label: 'Fenrir (Strong Mature)' },
];

const HAIR_OPTIONS: Array<{ value: HairStyle; label: string }> = [
  { value: 'bob', label: 'Bob Hair' },
  { value: 'short', label: 'Short Cut' },
  { value: 'parted', label: 'Parted Hair' },
  { value: 'ponytail', label: 'Ponytail' },
];

export const SceneStep: React.FC<SceneStepProps> = ({
  sceneConfig,
  isGenerating,
  generationError,
  onChange,
  onBack,
  onGenerateStoryboard,
  onUseCurrentStoryboard,
}) => {
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const updateChar = (id: string, patch: Partial<CharacterCast>) => {
    onChange({
      ...sceneConfig,
      characters: sceneConfig.characters.map((c) =>
        c.id === id ? { ...c, ...patch } : c
      ),
    });
  };

  const handleAddChar = () => {
    const newChar: CharacterCast = {
      id: `char-${Date.now()}`,
      name: `Friend ${sceneConfig.characters.length + 1}`,
      role: 'Supporting character',
      outfitDescription: 'Warm knit cardigan, dark pants',
      shirtColor: '#D99B82',
      hairColor: '#2B303A',
      skinTone: '#F5D0B8',
      hairStyle: 'short',
      glasses: false,
      voiceName: 'Zephyr',
    };
    onChange({
      ...sceneConfig,
      characters: [...sceneConfig.characters, newChar],
    });
  };

  const handleRemoveChar = (id: string) => {
    if (sceneConfig.characters.length <= 1) return;
    onChange({
      ...sceneConfig,
      characters: sceneConfig.characters.filter((c) => c.id !== id),
    });
  };

  return (
    <section className="space-y-8">
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-[#2563EB]">Step 2 of 5</p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A2433]">
          Set the Scene & Visual Style
        </h1>
        <p className="text-base sm:text-lg text-[#4E5D73] max-w-2xl">
          Describe the place, cast, and situation. Your characters keep the same outfits and colors across every beat.
        </p>
      </div>

      {/* Place & Situation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[#DCE4F0] bg-white p-5 space-y-2.5">
          <label className="block space-y-2">
            <span className="block text-base font-semibold text-[#1A2433]">
              Place (장소)
            </span>
            <textarea
              rows={3}
              value={sceneConfig.place}
              onChange={(e) =>
                onChange({ ...sceneConfig, place: e.target.value })
              }
              placeholder="e.g., Cozy neighborhood cafe counter, sofa corner, back storage room"
              className="w-full rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] p-3.5 text-base sm:text-lg text-[#1A2433] focus:bg-white focus:border-[#2563EB] focus:outline-none"
            />
          </label>
        </div>

        <div className="rounded-2xl border border-[#DCE4F0] bg-white p-5 space-y-2.5">
          <label className="block space-y-2">
            <span className="block text-base font-semibold text-[#1A2433]">
              Situation (상황)
            </span>
            <textarea
              rows={3}
              value={sceneConfig.situation}
              onChange={(e) =>
                onChange({ ...sceneConfig, situation: e.target.value })
              }
              placeholder="e.g., A tired student barista thinks she won the lottery and quits, then checks the ticket date."
              className="w-full rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] p-3.5 text-base sm:text-lg text-[#1A2433] focus:bg-white focus:border-[#2563EB] focus:outline-none"
            />
          </label>
        </div>
      </div>

      {/* Characters (Consistent Outfits & Colors) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#1A2433]">
              Characters & Consistent Outfits
            </h2>
            <p className="text-sm sm:text-base text-[#4E5D73]">
              Same characters, outfits, and color palette appear in all 4 video beats.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddChar}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#BFD5F5] bg-[#EDF4FF] hover:bg-[#DCEAFE] text-[#153E75] font-semibold text-sm sm:text-base inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Character
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {sceneConfig.characters.map((char) => (
            <div
              key={char.id}
              className="rounded-2xl border border-[#DCE4F0] bg-white p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-8 h-8 rounded-full border border-[#DCE4F0] shrink-0"
                    style={{ backgroundColor: char.shirtColor }}
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={char.name}
                    onChange={(e) => updateChar(char.id, { name: e.target.value })}
                    aria-label="Character name"
                    className="font-bold text-lg text-[#1A2433] bg-transparent border-b border-transparent focus:border-[#2563EB] focus:outline-none w-36"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveChar(char.id)}
                  disabled={sceneConfig.characters.length <= 1}
                  aria-label={`Remove ${char.name}`}
                  className="min-h-[40px] min-w-[40px] rounded-lg text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#4E5D73]">Role</span>
                <input
                  type="text"
                  value={char.role}
                  onChange={(e) => updateChar(char.id, { role: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1A2433]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#4E5D73]">
                  Outfit & Appearance
                </span>
                <input
                  type="text"
                  value={char.outfitDescription}
                  onChange={(e) =>
                    updateChar(char.id, { outfitDescription: e.target.value })
                  }
                  className="w-full min-h-[42px] rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1A2433]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4E5D73]">
                    English Voice
                  </span>
                  <select
                    value={char.voiceName}
                    onChange={(e) =>
                      updateChar(char.id, {
                        voiceName: e.target.value as VoicePreset,
                      })
                    }
                    className="w-full min-h-[42px] rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] px-2.5 py-2 text-sm text-[#1A2433]"
                  >
                    {VOICE_OPTIONS.map((v) => (
                      <option key={v.value} value={v.value}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4E5D73]">
                    Hairstyle
                  </span>
                  <select
                    value={char.hairStyle}
                    onChange={(e) =>
                      updateChar(char.id, {
                        hairStyle: e.target.value as HairStyle,
                      })
                    }
                    className="w-full min-h-[42px] rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] px-2.5 py-2 text-sm text-[#1A2433]"
                  >
                    {HAIR_OPTIONS.map((h) => (
                      <option key={h.value} value={h.value}>
                        {h.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#4E5D73]">
                  Outfit Color
                </span>
                <div className="flex items-center gap-2">
                  {SHIRT_PALETTE.map((swatch) => {
                    const active = char.shirtColor === swatch.hex;
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => updateChar(char.id, { shirtColor: swatch.hex })}
                        aria-label={`${char.name} outfit ${swatch.name}`}
                        className={`w-9 h-9 rounded-full border-2 flex items-center justify-center transition-transform cursor-pointer ${
                          active ? 'border-[#1A2433] scale-110' : 'border-white'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      >
                        {active && <Check className="w-4 h-4 text-white drop-shadow" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Style Menu */}
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-[#1A2433]">Style Menu</h2>
          <p className="text-sm sm:text-base text-[#4E5D73]">
            Choose one visual look for all 4 clips.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STYLE_OPTIONS.map((styleOpt) => {
            const isSelected = sceneConfig.style === styleOpt.id;
            return (
              <button
                key={styleOpt.id}
                type="button"
                onClick={() => onChange({ ...sceneConfig, style: styleOpt.id })}
                className={`text-left rounded-2xl border p-3 transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#2563EB] bg-[#EFF5FF] ring-2 ring-[#2563EB]/20'
                    : 'border-[#DCE4F0] bg-white hover:border-[#94A3B8]'
                }`}
              >
                <div className="relative overflow-hidden rounded-xl aspect-[4/3] bg-[#E2E8F0] mb-3">
                  {!brokenImages[styleOpt.id] ? (
                    <img
                      src={styleOpt.previewImage}
                      alt={`${styleOpt.label} style preview`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [styleOpt.id]: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#DCEAFE] to-[#E2E8F0] text-[#334155]">
                      <Film className="w-8 h-8 mb-1" />
                      <span className="text-sm font-semibold">{styleOpt.label}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-bold text-[#1A2433]">
                    {styleOpt.label}
                  </span>
                  {isSelected && (
                    <span className="text-xs font-semibold text-[#2563EB]">Selected</span>
                  )}
                </div>
                <p className="text-sm text-[#4E5D73] mt-0.5">{styleOpt.koreanLabel}</p>
                <p className="text-sm text-[#4E5D73] mt-1.5 leading-snug">
                  {styleOpt.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {generationError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-base text-[#991B1B]"
        >
          {generationError}
        </div>
      )}

      {/* Navigation Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[52px] px-6 py-3 rounded-xl border border-[#DCE4F0] bg-white hover:bg-[#F1F5F9] text-[#1A2433] font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          Back to Expressions
        </button>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            onClick={onUseCurrentStoryboard}
            disabled={isGenerating}
            className="min-h-[52px] px-6 py-3 rounded-xl border border-[#DCE4F0] bg-white hover:bg-[#F1F5F9] text-[#1A2433] font-semibold text-base transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            View Current Storyboard
          </button>

          <button
            type="button"
            onClick={onGenerateStoryboard}
            disabled={isGenerating}
            className="min-h-[54px] px-8 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white font-semibold text-lg inline-flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Writing 4-Beat Script...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                Generate AI Storyboard
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
