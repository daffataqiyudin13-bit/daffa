
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { ContentStyle, UploadedFile } from "../types";

export const getCreativePlan = async (
  style: ContentStyle,
  description: string,
  productImage?: UploadedFile,
  modelImage?: UploadedFile,
  backgroundImage?: UploadedFile
) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const instruction = `
    Anda adalah Sutradara Iklan Komersial Realis (Realistic Commercial Director). 
    Tugas: Rancang storyboard visual untuk: ${style}.
    Produk: ${description}
    
    PRINSIP UTAMA:
    1. REALISTIC & LIFESTYLE: Visual harus terlihat seperti rekaman nyata/fotografi profesional, BUKAN fiksi ilmiah atau fantasi abstrak.
    2. HUMAN CENTRIC: Minimal 4 dari 5 shot HARUS menampilkan model manusia yang berinteraksi dengan produk secara natural.
    3. KONSISTENSI KARAKTER: Tetapkan satu deskripsi fisik detail untuk model (warna rambut, ras, baju) dan ULANGI deskripsi tersebut di SETIAP visualPrompt.
    
    DEFINISI GERAKAN KAMERA (Gunakan istilah ini):
    - Zoom: Zoom in/out lensa secara optik.
    - Pan: Gerakan horizontal kiri/kanan (tripod).
    - Tilt: Gerakan vertikal atas/bawah.
    - Dolly: Kamera maju/mundur fisik mendekati/menjauhi subjek.
    - Track/Follow: Kamera bergerak sejajar mengikuti subjek (samping/belakang).
    - Pedestal: Kamera naik/turun vertikal (elevator).
    - Arc: Kamera bergerak melingkar mengitari objek.

    TUGAS DETAIL (JSON FORMAT):
    1. Master Scene: Deskripsi karakter & lokasi yang "Grounded" (nyata).
    2. TikTok Script: Naskah natural.
    3. 5 Shot Storyboard:
       - visualPrompt: Deskripsi visual fotorealistik. JANGAN lupa menyertakan deskripsi fisik karakter di sini agar konsisten.
       - cameraMovement: Format: "[Nama Gerakan]: [Detail aktivitas]". 
         Contoh: "Dolly In: Kamera maju perlahan ke arah wanita saat ia tersenyum setelah minum." atau "Arc: Mengitari produk untuk memperlihatkan tekstur samping."

    Pastikan variasi gerakan kamera (jangan Dolly semua).
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: {
        parts: [
            { text: instruction },
            ...(productImage ? [{ inlineData: { data: productImage.base64, mimeType: productImage.type } }] : []),
            ...(modelImage ? [{ inlineData: { data: modelImage.base64, mimeType: modelImage.type } }] : []),
            ...(backgroundImage ? [{ inlineData: { data: backgroundImage.base64, mimeType: backgroundImage.type } }] : [])
        ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          masterScene: {
            type: Type.OBJECT,
            properties: {
              character: { type: Type.STRING, description: "Detailed physical description of the model to ensure consistency" },
              outfit: { type: Type.STRING },
              location: { type: Type.STRING },
              tiktokScript: { type: Type.STRING }
            },
            required: ['character', 'outfit', 'location', 'tiktokScript']
          },
          shots: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                visualPrompt: { type: Type.STRING, description: "Full scene description including character details" },
                cameraMovement: { type: Type.STRING, description: "Technical camera move + narrative context" }
              },
              required: ['visualPrompt', 'cameraMovement']
            }
          }
        },
        required: ['masterScene', 'shots']
      }
    }
  });

  return JSON.parse(response.text);
};

export const generateImage = async (
  prompt: string,
  productImage?: UploadedFile,
  modelImage?: UploadedFile,
  fashionItem?: UploadedFile
) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  // Prompt difokuskan pada Realisme Fotografi
  const enhancedPrompt = `Raw commercial photography, photorealistic, 8k, highly detailed, shot on 85mm lens, natural lighting, sharp focus. Scene: ${prompt}`;

  const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [{ text: enhancedPrompt }];
  
  if (modelImage) {
    parts.push({ 
      text: "Reference for character face and body (maintain consistency with this person):" 
    });
    parts.push({ inlineData: { data: modelImage.base64, mimeType: modelImage.type } });
  }
  
  if (fashionItem) {
      parts.push({ inlineData: { data: fashionItem.base64, mimeType: fashionItem.type } });
  } else if (productImage) {
      parts.push({ 
        text: "Reference for product details (place realistically in the scene):" 
      });
      parts.push({ inlineData: { data: productImage.base64, mimeType: productImage.type } });
  }

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: { parts }
  });

  let base64 = '';
  if (response.candidates && response.candidates[0].content.parts) {
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        base64 = `data:image/png;base64,${part.inlineData.data}`;
        break;
      }
    }
  }
  
  return base64;
};

export const generateTTS = async (text: string, voiceName: string) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: `Say with natural conversational tone: ${text}` }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName }
        }
      }
    }
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  return base64Audio;
};

export function base64ToUint8Array(base64: string) {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
}

export function pcmToWav(pcmData: Int16Array, numChannels: number, sampleRate: number) {
    const buffer = new ArrayBuffer(44 + pcmData.byteLength);
    const view = new DataView(buffer);
    const writeString = (v: DataView, o: number, s: string) => {
        for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
    };
    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + pcmData.byteLength, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * 2, true);
    view.setUint16(32, numChannels * 2, true);
    view.setUint16(34, 16, true);
    writeString(view, 36, 'data');
    view.setUint32(40, pcmData.byteLength, true);
    const pcmView = new Int16Array(buffer, 44);
    pcmView.set(pcmData);
    return new Blob([buffer], { type: 'audio/wav' });
}
