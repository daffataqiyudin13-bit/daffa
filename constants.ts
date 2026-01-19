
import { ContentStyle } from './types';

export const STORY_FLOWS = {
  [ContentStyle.LIVE_SHOWCASE]: [
    { id: 'problem', label: 'The Problem: Visualisasi masalah (tanpa produk utama).' },
    { id: 'reveal', label: 'The Product Reveal: Bidikan sinematik yang memperkenalkan produk.' },
    { id: 'action', label: 'The Solution in Action: Model menggunakan produk untuk mengatasi masalah.' },
    { id: 'result', label: 'The Positive Result: Model terlihat puas dengan hasil dari produk.' },
    { id: 'presenter', label: 'The Presenter: Model menatap langsung ke kamera.' }
  ],
  [ContentStyle.QUICK_INSIGHT]: [
    { id: 'hook', label: 'Cinematic Hook: Bidikan lebar yang indah dari produk.' },
    { id: 'closeup', label: 'Feature Close-Up: Bidikan close-up pada detail terbaik.' },
    { id: 'solution1', label: 'Solution Part 1: Model menggunakan produk dari satu sudut.' },
    { id: 'solution2', label: 'Solution Part 2: Model menggunakan produk dari sudut lain.' },
    { id: 'result', label: 'The Satisfying Result: Hasil akhir yang memuaskan.' }
  ],
  [ContentStyle.EDITORIAL_SHOTS]: [
    { id: 'fisheye', label: 'Fisheye High Angle: Tampilan artistik dari atas.' },
    { id: 'coolpose', label: 'Normal Angle - Cool Pose: Pose keren dari depan.' }, 
    { id: 'seated', label: 'Seated Studio Pose: Pose duduk yang stylis.' },
    { id: 'halfbody', label: 'Half Body Close-Up: Fokus pada detail pakaian atas.' },
    { id: 'fabric', label: 'Interacting with Fabric: Menunjukkan tekstur bahan.' }
  ],
  [ContentStyle.FOCUS_PRODUK]: [
    { id: 'wide', label: 'Wide Shot: Produk di lingkungannya.' },
    { id: 'closeup', label: 'Extreme Close-Up: Fokus pada tekstur produk.' },
    { id: 'top-down', label: 'Top-Down: Bidikan lurus dari atas.' },
    { id: 'dynamic-angle', label: 'Dynamic Angle: Bidikan 45 derajat.' },
    { id: 'hero-shot', label: 'Hero Shot: Tampilan produk secara utuh.' }
  ],
  [ContentStyle.RUNWAY_MODE]: [
      { id: 'walk', label: 'Runway Walk: Pakaian Utama 1' }
  ]
};

export const TTS_VOICES = [
  { id: 'Puck', name: 'Wanita - Ceria' },
  { id: 'Leda', name: 'Wanita - Dewasa' },
  { id: 'Aoede', name: 'Wanita - Santai' }, 
  { id: 'Orus', name: 'Pria - Tegas' },
  { id: 'Charon', name: 'Pria - Ramah' },
  { id: 'Fenrir', name: 'Pria - Bersemangat' }
];

export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
export const LIBRARY_MAX_FILE_SIZE = 500 * 1024; // 500KB for storage
