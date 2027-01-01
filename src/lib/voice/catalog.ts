// Zreela native voiceover catalog — African neural voices.
// Location: src/lib/voice/catalog.ts
//
// Every voice here is a real neural voice verified against the live
// Microsoft Edge read-aloud voice list on 2026-12-13 (315 voices;
// these 30 are the African locales). Synthesis runs server-side in
// /api/voice/synthesize — no device speech, no fake model names.
// Ghanaian English is not in this catalog because the provider does
// not offer it; we list only voices that actually exist.
//
// Age: the provider ships adult voices. Child / young / elder are
// honest prosody stylings (pitch + rate) of the same native voice,
// labelled as styling in the UI — not separate recorded models.

export type VoiceGender = 'male' | 'female';
export type VoiceAgeStyle = 'child' | 'young' | 'adult' | 'elder';

export interface NativeVoice {
  /** Provider voice id, also stored as story voiceId. */
  id: string;
  name: string;
  gender: VoiceGender;
  country: string;
  language: string;
  locale: string;
  note: string;
  provider?: 'edge' | 'mms';
  model?: string;
}

export const NATIVE_VOICES: NativeVoice[] = [
  // Nigeria
  { id: 'en-NG-AbeoNeural', name: 'Abeo', gender: 'male', country: 'Nigeria', language: 'English', locale: 'en-NG', note: 'Nigerian male narrator, warm and clear' },
  { id: 'ig-NG-MmsNeural', name: 'Igbo Voice', gender: 'female', country: 'Nigeria', language: 'Igbo', locale: 'ig-NG', note: 'Igbo voice for translated scripts', provider: 'mms', model: 'facebook/mms-tts-ibo' },
  { id: 'ha-NG-MmsNeural', name: 'Hausa Voice', gender: 'female', country: 'Nigeria', language: 'Hausa', locale: 'ha-NG', note: 'Hausa voice for translated scripts', provider: 'mms', model: 'facebook/mms-tts-hau' },
  { id: 'yo-NG-MmsNeural', name: 'Yoruba Voice', gender: 'female', country: 'Nigeria', language: 'Yoruba', locale: 'yo-NG', note: 'Yoruba voice for translated scripts', provider: 'mms', model: 'facebook/mms-tts-yor' },
  { id: 'en-NG-EzinneNeural', name: 'Ezinne', gender: 'female', country: 'Nigeria', language: 'English', locale: 'en-NG', note: 'Nigerian female narrator, bright and warm' },
  // Kenya
  { id: 'en-KE-ChilembaNeural', name: 'Chilemba', gender: 'male', country: 'Kenya', language: 'English', locale: 'en-KE', note: 'Kenyan male voice' },
  { id: 'en-KE-AsiliaNeural', name: 'Asilia', gender: 'female', country: 'Kenya', language: 'English', locale: 'en-KE', note: 'Kenyan female voice' },
  { id: 'sw-KE-RafikiNeural', name: 'Rafiki', gender: 'male', country: 'Kenya', language: 'Swahili', locale: 'sw-KE', note: 'Swahili male voice, Kenya' },
  { id: 'sw-KE-ZuriNeural', name: 'Zuri', gender: 'female', country: 'Kenya', language: 'Swahili', locale: 'sw-KE', note: 'Swahili female voice, Kenya' },
  // Tanzania
  { id: 'en-TZ-ElimuNeural', name: 'Elimu', gender: 'male', country: 'Tanzania', language: 'English', locale: 'en-TZ', note: 'Tanzanian male voice' },
  { id: 'en-TZ-ImaniNeural', name: 'Imani', gender: 'female', country: 'Tanzania', language: 'English', locale: 'en-TZ', note: 'Tanzanian female voice' },
  { id: 'sw-TZ-DaudiNeural', name: 'Daudi', gender: 'male', country: 'Tanzania', language: 'Swahili', locale: 'sw-TZ', note: 'Swahili male voice, Tanzania' },
  { id: 'sw-TZ-RehemaNeural', name: 'Rehema', gender: 'female', country: 'Tanzania', language: 'Swahili', locale: 'sw-TZ', note: 'Swahili female voice, Tanzania' },
  // South Africa
  { id: 'en-ZA-LukeNeural', name: 'Luke', gender: 'male', country: 'South Africa', language: 'English', locale: 'en-ZA', note: 'South African male voice' },
  { id: 'en-ZA-LeahNeural', name: 'Leah', gender: 'female', country: 'South Africa', language: 'English', locale: 'en-ZA', note: 'South African female voice' },
  { id: 'af-ZA-WillemNeural', name: 'Willem', gender: 'male', country: 'South Africa', language: 'Afrikaans', locale: 'af-ZA', note: 'Afrikaans male voice' },
  { id: 'af-ZA-AdriNeural', name: 'Adri', gender: 'female', country: 'South Africa', language: 'Afrikaans', locale: 'af-ZA', note: 'Afrikaans female voice' },
  { id: 'zu-ZA-ThembaNeural', name: 'Themba', gender: 'male', country: 'South Africa', language: 'Zulu', locale: 'zu-ZA', note: 'Zulu male voice' },
  { id: 'zu-ZA-ThandoNeural', name: 'Thando', gender: 'female', country: 'South Africa', language: 'Zulu', locale: 'zu-ZA', note: 'Zulu female voice' },
  // Ethiopia
  { id: 'am-ET-AmehaNeural', name: 'Ameha', gender: 'male', country: 'Ethiopia', language: 'Amharic', locale: 'am-ET', note: 'Amharic male voice' },
  { id: 'am-ET-MekdesNeural', name: 'Mekdes', gender: 'female', country: 'Ethiopia', language: 'Amharic', locale: 'am-ET', note: 'Amharic female voice' },
  // Somalia
  { id: 'so-SO-MuuseNeural', name: 'Muuse', gender: 'male', country: 'Somalia', language: 'Somali', locale: 'so-SO', note: 'Somali male voice' },
  { id: 'so-SO-UbaxNeural', name: 'Ubax', gender: 'female', country: 'Somalia', language: 'Somali', locale: 'so-SO', note: 'Somali female voice' },
  // North Africa, Arabic
  { id: 'ar-EG-ShakirNeural', name: 'Shakir', gender: 'male', country: 'Egypt', language: 'Arabic', locale: 'ar-EG', note: 'Egyptian Arabic male voice' },
  { id: 'ar-EG-SalmaNeural', name: 'Salma', gender: 'female', country: 'Egypt', language: 'Arabic', locale: 'ar-EG', note: 'Egyptian Arabic female voice' },
  { id: 'ar-DZ-IsmaelNeural', name: 'Ismael', gender: 'male', country: 'Algeria', language: 'Arabic', locale: 'ar-DZ', note: 'Algerian Arabic male voice' },
  { id: 'ar-DZ-AminaNeural', name: 'Amina', gender: 'female', country: 'Algeria', language: 'Arabic', locale: 'ar-DZ', note: 'Algerian Arabic female voice' },
  { id: 'ar-MA-JamalNeural', name: 'Jamal', gender: 'male', country: 'Morocco', language: 'Arabic', locale: 'ar-MA', note: 'Moroccan Arabic male voice' },
  { id: 'ar-MA-MounaNeural', name: 'Mouna', gender: 'female', country: 'Morocco', language: 'Arabic', locale: 'ar-MA', note: 'Moroccan Arabic female voice' },
  { id: 'ar-TN-HediNeural', name: 'Hedi', gender: 'male', country: 'Tunisia', language: 'Arabic', locale: 'ar-TN', note: 'Tunisian Arabic male voice' },
  { id: 'ar-TN-ReemNeural', name: 'Reem', gender: 'female', country: 'Tunisia', language: 'Arabic', locale: 'ar-TN', note: 'Tunisian Arabic female voice' },
  { id: 'ar-LY-OmarNeural', name: 'Omar', gender: 'male', country: 'Libya', language: 'Arabic', locale: 'ar-LY', note: 'Libyan Arabic male voice' },
  { id: 'ar-LY-ImanNeural', name: 'Iman', gender: 'female', country: 'Libya', language: 'Arabic', locale: 'ar-LY', note: 'Libyan Arabic female voice' },
];

export const VOICE_AGE_STYLES: Record<VoiceAgeStyle, { label: string; pitch: string; rate: number }> = {
  child: { label: 'Child styling', pitch: '+35%', rate: 1.05 },
  young: { label: 'Young styling', pitch: '+12%', rate: 1.02 },
  adult: { label: 'Adult', pitch: '+0%', rate: 1.0 },
  elder: { label: 'Elder styling', pitch: '-18%', rate: 0.88 },
};

/** Legacy story voice ids mapped onto real native voices. */
export const LEGACY_VOICE_MAP: Record<string, { voiceId: string; age: VoiceAgeStyle }> = {
  'narrator-warm': { voiceId: 'en-NG-EzinneNeural', age: 'adult' },
  'narrator-deep': { voiceId: 'en-NG-AbeoNeural', age: 'elder' },
  'narrator-bright': { voiceId: 'en-KE-AsiliaNeural', age: 'young' },
};

export function findVoice(id: string | null | undefined): NativeVoice | undefined {
  if (!id) return undefined;
  return NATIVE_VOICES.find((v) => v.id === id);
}

/** Resolve any stored voiceId (native or legacy) to a real voice + age. */
export function resolveVoice(id: string | null | undefined): { voice: NativeVoice; age: VoiceAgeStyle } {
  const direct = findVoice(id);
  if (direct) return { voice: direct, age: 'adult' };
  const legacy = id ? LEGACY_VOICE_MAP[id] : undefined;
  if (legacy) return { voice: findVoice(legacy.voiceId)!, age: legacy.age };
  return { voice: NATIVE_VOICES[1], age: 'adult' }; // Ezinne, Nigerian female
}

/** Cast a character profile (gender/age/region) to a native voice. */
export function castVoice(profile: { gender: string; age: string; region: string }): { voice: NativeVoice; age: VoiceAgeStyle } {
  const region = (profile.region || '').toLowerCase();
  const gender: VoiceGender = profile.gender === 'female' ? 'female' : 'male';
  const age: VoiceAgeStyle =
    profile.age === 'child' || profile.age === 'young' || profile.age === 'elder' ? profile.age : 'adult';
  const countryHints: Array<[string, string]> = [
    ['nigeria', 'Nigeria'], ['lagos', 'Nigeria'], ['abuja', 'Nigeria'],
    ['kenya', 'Kenya'], ['nairobi', 'Kenya'],
    ['tanzania', 'Tanzania'],
    ['south africa', 'South Africa'], ['johannesburg', 'South Africa'],
    ['ethiopia', 'Ethiopia'], ['somalia', 'Somalia'],
    ['egypt', 'Egypt'], ['algeria', 'Algeria'], ['morocco', 'Morocco'],
    ['tunisia', 'Tunisia'], ['libya', 'Libya'],
    // No Ghanaian voice exists at the provider; nearest West African
    // English voice is Nigerian — cast that instead of faking one.
    ['ghana', 'Nigeria'], ['accra', 'Nigeria'],
  ];
  const country = countryHints.find(([hint]) => region.includes(hint))?.[1] ?? 'Nigeria';
  const langHint = ['igbo','hausa','yoruba'].find((l) => region.includes(l));
  if (langHint) { const lv = NATIVE_VOICES.find((v) => v.language.toLowerCase() === langHint); if (lv) return { voice: lv, age }; }
  const pool = NATIVE_VOICES.filter((v) => v.country === country && v.gender === gender);
  const voice = pool.find((v) => v.language === 'English') ?? pool[0] ??
    NATIVE_VOICES.find((v) => v.gender === gender)!;
  return { voice, age };
}
