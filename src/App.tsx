import {useMemo, useState} from 'react';
import {AlertCircle, Check, Copy, Loader2, Mic, Sparkles, Trash2} from 'lucide-react';
import {TakesHistory} from './components/TakesHistory';
import {TopBar} from './components/TopBar';
import {VoiceDirectionPanel} from './components/VoiceDirectionPanel';
import {VoiceoverTake, WaveformPlayer} from './components/WaveformPlayer';
import {
  DEFAULT_AD_SCRIPT,
  DELIVERY_PRESETS,
  MAX_SCRIPT_CHARACTERS,
  MaleVoiceId,
  SynthesisMode,
  analyzeScript,
} from './utils/voiceover';

const AD_BEATS = [
  {
    index: '01. Hook',
    timing: '00:00 – 00:12',
    focus: 'Stop the scroll',
    copy: 'Calls out wasted Facebook & Instagram Ad spend where clicks arrive without orders.',
  },
  {
    index: '02. System Diagnosis',
    timing: '00:12 – 00:46',
    focus: 'Audience · Creative · Website',
    copy: 'Breaks down the three conversion bottlenecks: wrong targeting, product-only videos, and weak store trust.',
  },
  {
    index: '03. Call to Action',
    timing: '00:46 – End',
    focus: 'DM "STORE"',
    copy: 'Directs store owners to message Digital Business Solution for a tailored growth audit.',
  },
];

export default function App() {
  const [scriptText, setScriptText] = useState<string>(DEFAULT_AD_SCRIPT);
  const [selectedVoice, setSelectedVoice] = useState<MaleVoiceId>('Fenrir');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(DELIVERY_PRESETS[0].id);
  const [stylePrompt, setStylePrompt] = useState<string>(DELIVERY_PRESETS[0].stylePrompt);
  const [synthesisMode, setSynthesisMode] = useState<SynthesisMode>('expressive');

  const [isGenerating, setIsGenerating] = useState(false);
  const [isPolishing, setIsPolishing] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [takes, setTakes] = useState<VoiceoverTake[]>([]);
  const [activeTakeId, setActiveTakeId] = useState<string | null>(null);

  const analysis = useMemo(() => analyzeScript(scriptText), [scriptText]);
  const isDefaultScript = scriptText.trim() === DEFAULT_AD_SCRIPT.trim();

  const activeTake = useMemo(
    () => takes.find((t) => t.id === activeTakeId) ?? takes[0] ?? null,
    [takes, activeTakeId]
  );

  const activePresetLabel = useMemo(() => {
    const found = DELIVERY_PRESETS.find((p) => p.id === selectedPresetId);
    return found ? found.label : 'Custom Direction';
  }, [selectedPresetId]);

  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = DELIVERY_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setStylePrompt(preset.stylePrompt);
    }
  };

  const handleStylePromptChange = (value: string) => {
    setStylePrompt(value);
    const matched = DELIVERY_PRESETS.find((p) => p.stylePrompt === value);
    if (matched) {
      setSelectedPresetId(matched.id);
    } else {
      setSelectedPresetId('custom');
    }
  };

  const handleRestoreOriginal = () => {
    setScriptText(DEFAULT_AD_SCRIPT);
    setErrorMessage(null);
  };

  const handleCopyScript = async () => {
    if (!scriptText.trim()) return;
    try {
      await navigator.clipboard.writeText(scriptText);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1800);
    } catch {
      setErrorMessage('Could not copy script to clipboard.');
    }
  };

  const handleClearScript = () => {
    setScriptText('');
    setErrorMessage(null);
  };

  const handlePolishScript = async () => {
    if (!scriptText.trim()) {
      setErrorMessage('Enter a script before refining ad pacing.');
      return;
    }

    setErrorMessage(null);
    setIsPolishing(true);
    try {
      const response = await fetch('/api/tts/polish-script', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({text: scriptText, goal: 'pacing'}),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to refine script pacing.');
      }
      if (data.polishedText) {
        setScriptText(data.polishedText);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to refine script right now.';
      setErrorMessage(msg);
    } finally {
      setIsPolishing(false);
    }
  };

  const handleGenerateVoiceover = async () => {
    if (!scriptText.trim()) {
      setErrorMessage('Please enter your voiceover script before generating audio.');
      return;
    }
    if (scriptText.trim().length > MAX_SCRIPT_CHARACTERS) {
      setErrorMessage(`Script must be under ${MAX_SCRIPT_CHARACTERS} characters.`);
      return;
    }

    setErrorMessage(null);
    setIsGenerating(true);

    try {
      const response = await fetch('/api/tts/generate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          text: scriptText,
          voiceName: selectedVoice,
          style: stylePrompt,
          mode: synthesisMode,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate male voiceover.');
      }

      const nextNumber = takes.length + 1;
      const newTake: VoiceoverTake = {
        id: `take-${Date.now()}-${nextNumber}`,
        takeNumber: nextNumber,
        voiceName: selectedVoice,
        styleLabel: activePresetLabel,
        modelUsed: data.modelUsed || 'gemini-3.8-flash-tts',
        durationSeconds: Number(data.durationSeconds) || analysis.estimatedSeconds,
        byteLength: Number(data.byteLength) || 0,
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/wav',
        createdAt: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}),
      };

      setTakes((prev) => [newTake, ...prev]);
      setActiveTakeId(newTake.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Audio synthesis failed.';
      setErrorMessage(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div id="studio-top" className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar
        onRestoreOriginal={handleRestoreOriginal}
        isDefaultScript={isDefaultScript}
      />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Studio Title & Unboxed Summary Metrics */}
        <section className="mb-8 border-b border-slate-200 pb-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-blue-700">
                Digital Business Solution · Commercial Audio Studio
              </p>
              <h1
                className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
                style={{textWrap: 'balance'}}
              >
                Male Ad Voiceover Generator
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Your Roman Urdu Meta & Instagram ad script is loaded below. Pick a male narrator, choose your delivery energy, and generate a ready-to-edit 24kHz WAV voiceover.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-600">
              <span>
                <strong className="font-mono text-slate-900 tabular-nums">{analysis.wordCount}</strong> words
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-mono text-slate-900 tabular-nums">{analysis.paragraphCount}</strong> script beats
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Est. runtime <strong className="font-mono text-slate-900 tabular-nums">{analysis.formattedDuration}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Output <strong className="font-mono text-slate-900">24kHz WAV</strong>
              </span>
            </div>
          </div>
        </section>

        {/* Main 2-Column Studio Workspace */}
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Column: Script Composer & Voice Direction */}
          <div
            id="script-workspace"
            className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label
                htmlFor="script-editor"
                className="font-display text-base font-semibold text-slate-900"
              >
                Voiceover Script
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePolishScript}
                  disabled={isPolishing || !scriptText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  {isPolishing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-blue-700" />
                  )}
                  <span>{isPolishing ? 'Polishing...' : 'Polish Ad Pacing'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyScript}
                  disabled={!scriptText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  {copiedScript ? (
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedScript ? 'Copied' : 'Copy'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearScript}
                  disabled={!scriptText}
                  aria-label="Clear script editor"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            <div className="mt-3">
              <textarea
                id="script-editor"
                rows={13}
                value={scriptText}
                onChange={(e) => {
                  setScriptText(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Paste or type your Roman Urdu, Urdu, or English voiceover script here..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50/40 p-4 text-[15px] leading-[1.7] text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  Blank lines create natural ad pauses between sentences.
                </span>
                <span
                  className={`font-mono tabular-nums ${
                    analysis.characterCount > MAX_SCRIPT_CHARACTERS
                      ? 'font-semibold text-red-700'
                      : ''
                  }`}
                >
                  {analysis.characterCount.toLocaleString()} / {MAX_SCRIPT_CHARACTERS.toLocaleString()} chars
                </span>
              </div>
            </div>

            <VoiceDirectionPanel
              selectedVoice={selectedVoice}
              onSelectVoice={setSelectedVoice}
              selectedPresetId={selectedPresetId}
              onSelectPreset={handleSelectPreset}
              stylePrompt={stylePrompt}
              onStylePromptChange={handleStylePromptChange}
              synthesisMode={synthesisMode}
              onSynthesisModeChange={setSynthesisMode}
            />

            {errorMessage && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                <div className="flex-1">{errorMessage}</div>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="text-xs font-semibold text-red-900 underline-offset-2 hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
              <div className="text-xs text-slate-500">
                Voice: <strong className="text-slate-800">{selectedVoice}</strong> · Style:{' '}
                <strong className="text-slate-800">{activePresetLabel}</strong>
              </div>

              <button
                type="button"
                onClick={handleGenerateVoiceover}
                disabled={isGenerating}
                className="inline-flex items-center gap-2.5 rounded-lg bg-blue-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-65 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Generating Voiceover...</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" />
                    <span>Generate Male Voiceover</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Column: Studio Output Player & Takes */}
          <aside
            id="studio-output"
            className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 lg:sticky lg:top-6"
          >
            <div className="flex items-baseline justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Studio Output
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Preview waveform, adjust reel speed, and export WAV.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {isGenerating
                  ? 'Synthesizing...'
                  : activeTake
                  ? `Take #${activeTake.takeNumber}`
                  : 'Ready'}
              </span>
            </div>

            <div className="pt-5 space-y-6">
              {isGenerating && !activeTake && (
                <div className="space-y-4 py-8 text-center">
                  <Loader2 className="mx-auto h-7 w-7 animate-spin text-blue-700" />
                  <div>
                    <p className="font-display text-sm font-semibold text-slate-900">
                      Recording {selectedVoice} voiceover
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Synthesizing {analysis.wordCount} words in 24kHz mono WAV...
                    </p>
                  </div>
                </div>
              )}

              {!isGenerating && !activeTake && (
                <div className="space-y-4 py-8 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
                    <Mic className="h-5 w-5" />
                  </div>
                  <div className="mx-auto max-w-xs">
                    <p className="font-display text-sm font-semibold text-slate-900">
                      No voiceover generated yet
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      Click Generate Male Voiceover to synthesize your Digital Business Solution script with {selectedVoice}.
                    </p>
                  </div>
                </div>
              )}

              {activeTake && <WaveformPlayer take={activeTake} />}

              <TakesHistory
                takes={takes}
                activeTakeId={activeTake?.id ?? null}
                onSelectTake={setActiveTakeId}
              />
            </div>
          </aside>
        </div>

        {/* Commercial Script Beat Breakdown */}
        <section id="beat-breakdown" className="mt-10 border-t border-slate-200 pt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Ad Delivery Structure
            </h2>
            <p className="text-xs text-slate-500">
              Recommended video edit pacing for your 12-beat script
            </p>
          </div>

          <div className="mt-4 grid gap-6 md:grid-cols-3">
            {AD_BEATS.map((beat) => (
              <div
                key={beat.index}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-slate-900">
                    {beat.index}
                  </h3>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {beat.timing}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-blue-700">
                  {beat.focus}
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  {beat.copy}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
