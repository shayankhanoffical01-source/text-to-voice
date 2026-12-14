import {
  DELIVERY_PRESETS,
  MALE_VOICES,
  MaleVoiceId,
  SynthesisMode,
} from '../utils/voiceover';

interface VoiceDirectionPanelProps {
  selectedVoice: MaleVoiceId;
  onSelectVoice: (voice: MaleVoiceId) => void;
  selectedPresetId: string;
  onSelectPreset: (presetId: string) => void;
  stylePrompt: string;
  onStylePromptChange: (value: string) => void;
  synthesisMode: SynthesisMode;
  onSynthesisModeChange: (mode: SynthesisMode) => void;
}

export function VoiceDirectionPanel({
  selectedVoice,
  onSelectVoice,
  selectedPresetId,
  onSelectPreset,
  stylePrompt,
  onStylePromptChange,
  synthesisMode,
  onSynthesisModeChange,
}: VoiceDirectionPanelProps) {
  return (
    <section id="voice-direction" className="space-y-6 pt-6 border-t border-slate-200">
      <div>
        <h2 className="font-display text-base font-semibold text-slate-900">
          Male Voice Cast
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Choose the male narrator timbre that fits your ad objective.
        </p>

        <div className="mt-3 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Male voice selection">
          {MALE_VOICES.map((voice) => {
            const active = selectedVoice === voice.id;
            return (
              <button
                key={voice.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectVoice(voice.id)}
                className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                  active
                    ? 'border-blue-700 bg-blue-50/60'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                }`}
              >
                <span className="font-display text-sm font-semibold text-slate-900">
                  {voice.name}
                </span>
                <span className="mt-0.5 text-xs font-medium text-blue-800">
                  {voice.timbre}
                </span>
                <span className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {voice.bestFor}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Delivery Tone & Pacing
            </h3>
            <p className="text-xs text-slate-500">
              Select a preset or fine-tune the vocal direction below.
            </p>
          </div>

          <div
            className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-1"
            role="group"
            aria-label="Synthesis pacing engine"
          >
            <button
              type="button"
              onClick={() => onSynthesisModeChange('expressive')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                synthesisMode === 'expressive'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Expressive Ad Pauses
            </button>
            <button
              type="button"
              onClick={() => onSynthesisModeChange('standard')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                synthesisMode === 'standard'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Fast Studio
            </button>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {DELIVERY_PRESETS.map((preset) => {
            const active = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`flex flex-col items-start rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-900 hover:border-slate-300'
                }`}
              >
                <span className="text-xs font-semibold whitespace-nowrap">
                  {preset.label}
                </span>
                <span
                  className={`mt-1 text-xs leading-snug ${
                    active ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {preset.summary}
                </span>
              </button>
            );
          })}
        </div>

        <div>
          <label
            htmlFor="voice-style-direction"
            className="block text-xs font-medium text-slate-700"
          >
            Vocal Direction Instructions
          </label>
          <textarea
            id="voice-style-direction"
            rows={3}
            value={stylePrompt}
            onChange={(e) => onStylePromptChange(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            placeholder="Describe tone, accent, pacing, and emphasis..."
          />
        </div>
      </div>
    </section>
  );
}
