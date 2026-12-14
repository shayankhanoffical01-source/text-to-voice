export type MaleVoiceId = 'Fenrir' | 'Charon' | 'Puck';

export type SynthesisMode = 'standard' | 'expressive';

export interface VoiceProfile {
  id: MaleVoiceId;
  name: string;
  timbre: string;
  bestFor: string;
}

export interface DeliveryPreset {
  id: string;
  label: string;
  summary: string;
  stylePrompt: string;
}

export interface ScriptAnalysis {
  wordCount: number;
  characterCount: number;
  paragraphCount: number;
  estimatedSeconds: number;
  formattedDuration: string;
}

export interface GenerateVoiceoverInput {
  text: string;
  voiceName: string;
  style: string;
  mode?: SynthesisMode;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  normalized?: {
    text: string;
    voiceName: MaleVoiceId;
    style: string;
    mode: SynthesisMode;
  };
}

export const DEFAULT_AD_SCRIPT = `Aapke Facebook aur Instagram Ads par roz paisa spend ho raha hai, clicks bhi aa rahe hain, lekin orders nahi aa rahe?

Toh ruk jaiye! Ho sakta hai problem aapke Ads mein nahi, balkay aapke poore E-commerce system mein ho.

Dekhiye, online business mein sirf Ads chala dena enough nahi hota.

Sabse pehle aapko samajhna hoga ke aapka product kis customer ke liye hai.

Agar aap wrong audience target kar rahe hain, toh clicks toh milenge, lekin buyers nahi milenge.

Doosri cheez hai aapka Ad Creative.

Kya aapki video customer ki problem solve karti hai? Kya aap product ke benefits samjha rahe hain? Ya sirf product dikha kar sale expect kar rahe hain?

Teesri aur sabse important cheez hai aapki website.

Customer Ad par click karta hai, website par aata hai, lekin agar product information, trust aur checkout experience acha nahi hai, toh woh purchase kiye baghair chala jata hai.

Isliye successful E-commerce ke liye right product, right audience, powerful creatives aur conversion-focused website zaroori hain.

Agar aapke store par clicks aa rahe hain lekin sales nahi, toh humein DM karein aur likhein STORE.

Digital Business Solution mein hum aapke business ki growth opportunities identify karne mein help karte hain.`;

export const MALE_VOICES: VoiceProfile[] = [
  {
    id: 'Fenrir',
    name: 'Fenrir',
    timbre: 'Confident & Persuasive',
    bestFor: 'High-converting Meta & Instagram Reels ads',
  },
  {
    id: 'Charon',
    name: 'Charon',
    timbre: 'Deep & Authoritative',
    bestFor: 'B2B agency authority & brand explainers',
  },
  {
    id: 'Puck',
    name: 'Puck',
    timbre: 'Warm & Conversational',
    bestFor: 'Relatable founder-style direct outreach',
  },
];

export const DELIVERY_PRESETS: DeliveryPreset[] = [
  {
    id: 'reel-persuasive',
    label: 'Persuasive Ad Hook',
    summary: 'Sharp hook, clear point-by-point emphasis, strong STORE CTA.',
    stylePrompt:
      'Confident, energetic young male commercial narrator speaking natural South Asian Roman Urdu and English business terms clearly, with punchy emphasis on key questions and a persuasive call-to-action.',
  },
  {
    id: 'agency-authority',
    label: 'Agency Consultant',
    summary: 'Calm, trustworthy advisor tone with measured pauses.',
    stylePrompt:
      'Deep, calm, authoritative male digital marketing strategist speaking crisp Roman Urdu and English at a steady, trustworthy pace with deliberate pauses between insights.',
  },
  {
    id: 'founder-direct',
    label: 'Direct & Conversational',
    summary: 'Friendly, one-on-one mentoring feel without hard selling.',
    stylePrompt:
      'Warm, approachable male mentor voice speaking conversational Roman Urdu directly to an online store owner, clear articulation and natural rhythm.',
  },
];

export const MAX_SCRIPT_CHARACTERS = 4000;

export function formatTimecode(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return '00:00';
  }
  const rounded = Math.round(totalSeconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function analyzeScript(text: string, speedMultiplier = 1): ScriptAnalysis {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      wordCount: 0,
      characterCount: 0,
      paragraphCount: 0,
      estimatedSeconds: 0,
      formattedDuration: '00:00',
    };
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  const paragraphs = trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0);
  const safeSpeed = speedMultiplier > 0 ? speedMultiplier : 1;
  // Commercial Roman Urdu narration typically runs ~145 words per minute (~2.42 wps)
  const baseSeconds = (words.length / 145) * 60 + Math.max(0, paragraphs.length - 1) * 0.45;
  const estimatedSeconds = Math.max(1, Math.round(baseSeconds / safeSpeed));

  return {
    wordCount: words.length,
    characterCount: trimmed.length,
    paragraphCount: paragraphs.length,
    estimatedSeconds,
    formattedDuration: formatTimecode(estimatedSeconds),
  };
}

export function validateGeneratePayload(input: GenerateVoiceoverInput): ValidationResult {
  const cleanText = typeof input.text === 'string' ? input.text.trim() : '';
  if (!cleanText) {
    return {
      valid: false,
      error: 'Please enter a voiceover script before generating audio.',
    };
  }

  if (cleanText.length > MAX_SCRIPT_CHARACTERS) {
    return {
      valid: false,
      error: `Script exceeds the ${MAX_SCRIPT_CHARACTERS}-character studio limit.`,
    };
  }

  const allowedVoices = new Set<MaleVoiceId>(MALE_VOICES.map((v) => v.id));
  if (!allowedVoices.has(input.voiceName as MaleVoiceId)) {
    return {
      valid: false,
      error: 'Select a valid male studio voice (Fenrir, Charon, or Puck).',
    };
  }

  const cleanStyle =
    typeof input.style === 'string' && input.style.trim().length > 0
      ? input.style.trim()
      : DELIVERY_PRESETS[0].stylePrompt;

  const mode: SynthesisMode = input.mode === 'expressive' ? 'expressive' : 'standard';

  return {
    valid: true,
    normalized: {
      text: cleanText,
      voiceName: input.voiceName as MaleVoiceId,
      style: cleanStyle,
      mode,
    },
  };
}

export function prepareTtsText(text: string, addBreathCues: boolean): string {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!addBreathCues) {
    return normalized;
  }

  const blocks = normalized
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);

  if (blocks.length <= 1) {
    return normalized;
  }

  return blocks.join('\n\n<breath> ');
}

export function estimateWavDurationSeconds(
  byteLength: number,
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16
): number {
  const headerBytes = 44;
  if (!Number.isFinite(byteLength) || byteLength <= headerBytes) {
    return 0;
  }
  const bytesPerSecond = sampleRate * channels * (bitsPerSample / 8);
  if (bytesPerSecond <= 0) {
    return 0;
  }
  return Number(((byteLength - headerBytes) / bytesPerSecond).toFixed(2));
}
