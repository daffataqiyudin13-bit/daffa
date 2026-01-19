
export enum ContentStyle {
  LIVE_SHOWCASE = 'live-showcase',
  QUICK_INSIGHT = 'quick-insight',
  EDITORIAL_SHOTS = 'editorial-shots',
  FOCUS_PRODUK = 'focus-produk',
  RUNWAY_MODE = 'runway-mode'
}

export type AspectRatio = '9:16' | '1:1' | '16:9';

export interface Asset {
  id?: string;
  name: string;
  type: 'product' | 'model' | 'background';
  base64: string;
  mimeType: string;
  createdAt?: any;
}

export interface UploadedFile {
  name: string;
  type: string;
  base64: string;
}

export interface MasterScene {
  character: string;
  outfit: string;
  location: string;
  tiktokScript?: string;
}

export interface GeneratedImage {
  base64: string;
  success: boolean;
  label: string;
  videoPrompt?: string; 
  cameraMovement?: string; // Fokus pada pergerakan kamera sinematik
}

export interface GeneratedContent {
  masterScene: MasterScene | null;
  images: GeneratedImage[];
  audioBlob: Blob | null;
  shotPrompts: string[];
}
