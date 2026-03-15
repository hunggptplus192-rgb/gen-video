
export enum AspectRatio {
  SQUARE = '1:1',
  PORTRAIT_3_4 = '3:4',
  LANDSCAPE_4_3 = '4:3',
  PORTRAIT_9_16 = '9:16',
  LANDSCAPE_16_9 = '16:9',
}

export enum AppMode {
  CREATE = 'CREATE',
  VIDEO = 'VIDEO',
  CAPTURE = 'CAPTURE',
  SCRIPT = 'SCRIPT',
  CREATIVE = 'CREATIVE',
}

export interface GeneratedImage {
  id: string;
  url: string;
  prompt: string;
  aspectRatio: AspectRatio;
  timestamp: number;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface Character {
  id: string;
  name: string;
  description: string; // English
  descriptionVn: string; // Vietnamese
  imagePreview?: string; // Base64 string for UI preview if available
  isLinked: boolean; // Determines if character is shared with Script view
}

export interface ScriptStructure {
  title: string;
  titleVn: string;
  opening: string;
  openingVn: string;
  body: string;
  bodyVn: string;
  conclusion: string;
  conclusionVn: string;
}

export interface VideoScene {
  sceneNumber: number;
  visualDescriptionVn: string; // Description in VN for user to understand
  strictPromptEn: string; // The actual prompt for the video model
  strictPromptVn: string; // Vietnamese translation of the prompt
  sourceImage?: string; // Base64 of the uploaded image used to generate this scene (replacing linkedImageId)
  grokVideoUrl?: string; // URL of generated Grok video for this scene
  grokVideoTaskId?: string; // Grok task ID for polling
}

export enum LoadingState {
  IDLE = 'IDLE',
  THINKING = 'THINKING', // Generating prompt
  GENERATING = 'GENERATING', // Generating image
  ANALYZING = 'ANALYZING', // Analyzing image
  ANALYZING_CHARACTER = 'ANALYZING_CHARACTER', // Analyzing character reference
  EDITING = 'EDITING', // Editing image
  TRANSLATING = 'TRANSLATING', // Translating text
  WRITING_SCRIPT = 'WRITING_SCRIPT', // Writing script
  GENERATING_SCENES = 'GENERATING_SCENES', // Breaking down script into scenes
  GENERATING_VIDEO_GROK = 'GENERATING_VIDEO_GROK', // Generating video via Grok API
  GENERATING_IMAGE_GROK = 'GENERATING_IMAGE_GROK', // Generating image via Grok API
}

export interface GrokVideoConfig {
  aspectRatio: string; // "9:16" | "16:9" | "1:1" | "2:3" | "3:2"
  videoLength: number; // 6 | 10
  resolutionName: string; // "480p" | "720p"
}
