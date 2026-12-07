export interface Language {
  id: string;
  label: string; // shown in Settings
  name: string; // used in the prompt
  speech: string; // BCP-47 tag for browser speech recognition (TTS mode)
}

export const LANGUAGES: Language[] = [
  { id: "hinglish", label: "Hinglish", name: "Hinglish (natural English mixed with Roman-script Hindi)", speech: "en-IN" },
  { id: "english", label: "English", name: "Indian English", speech: "en-IN" },
  { id: "hindi", label: "हिन्दी", name: "Hindi", speech: "hi-IN" },
  { id: "marathi", label: "मराठी", name: "Marathi", speech: "mr-IN" },
  { id: "bengali", label: "বাংলা", name: "Bengali", speech: "bn-IN" },
  { id: "tamil", label: "தமிழ்", name: "Tamil", speech: "ta-IN" },
  { id: "telugu", label: "తెలుగు", name: "Telugu", speech: "te-IN" },
  { id: "kannada", label: "ಕನ್ನಡ", name: "Kannada", speech: "kn-IN" },
  { id: "malayalam", label: "മലയാളം", name: "Malayalam", speech: "ml-IN" },
  { id: "gujarati", label: "ગુજરાતી", name: "Gujarati", speech: "gu-IN" },
  { id: "punjabi", label: "ਪੰਜਾਬੀ", name: "Punjabi", speech: "pa-IN" },
];

export const getLanguage = (id: string) => LANGUAGES.find((l) => l.id === id) || LANGUAGES[0];
