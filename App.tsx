
import React, { useState, useCallback, useRef } from 'react';
import JSZip from 'jszip';
import { 
    ContentStyle, 
    AspectRatio, 
    UploadedFile, 
    GeneratedContent, 
    GeneratedImage 
} from './types';
import { 
    STORY_FLOWS, 
    TTS_VOICES, 
    MAX_FILE_SIZE 
} from './constants';
import { 
    getCreativePlan, 
    generateImage, 
    generateTTS, 
    base64ToUint8Array, 
    pcmToWav 
} from './services/geminiService';
import { 
    Image as ImageIcon, 
    Video, 
    Download, 
    Play, 
    Pause, 
    Plus, 
    Check, 
    ChevronRight, 
    ExternalLink, 
    Loader2, 
    X,
    FolderOpen,
    Move,
    Maximize2
} from 'lucide-react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

const Card: React.FC<CardProps> = ({ children, className = "" }) => (
  <div className={`bg-white p-6 rounded-2xl shadow-sm border border-gray-200 ${className}`}>
    {children}
  </div>
);

interface ButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
}

const Button: React.FC<ButtonProps> = ({ 
    children, 
    onClick, 
    className = "", 
    disabled = false, 
    variant = "primary" 
}) => {
    const variants = {
        primary: "bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/20",
        secondary: "bg-orange-600 hover:bg-orange-700 text-white shadow-md shadow-orange-500/20",
        outline: "border border-gray-300 hover:bg-gray-50 text-gray-700",
        ghost: "hover:bg-gray-100 text-gray-600",
        danger: "bg-red-500 hover:bg-red-600 text-white"
    };
    return (
        <button 
            disabled={disabled}
            onClick={onClick}
            className={`px-4 py-3 rounded-lg font-semibold transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
        >
            {children}
        </button>
    );
};

export default function App() {
    const [selectedStyle, setSelectedStyle] = useState<ContentStyle | null>(null);
    const [selectedAspectRatio, setSelectedAspectRatio] = useState<AspectRatio>('9:16');
    const [showRatioModal, setShowRatioModal] = useState(false);
    const [description, setDescription] = useState("");
    const [uploadedFiles, setUploadedFiles] = useState<Record<string, UploadedFile | UploadedFile[]>>({});
    const [isGenerating, setIsGenerating] = useState(false);
    const [loadingMsg, setLoadingMsg] = useState("");
    const [isDownloading, setIsDownloading] = useState(false);
    const [generatedContent, setGeneratedContent] = useState<GeneratedContent>({
        masterScene: null,
        images: [],
        audioBlob: null,
        shotPrompts: []
    });
    const [selectedVoice, setSelectedVoice] = useState(TTS_VOICES[0].id);
    const [isPlaying, setIsPlaying] = useState(false);
    const audioRef = useRef<HTMLAudioElement>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, id: string, multiple = false) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        const processFile = (file: File): Promise<UploadedFile> => new Promise((resolve, reject) => {
            if (file.size > MAX_FILE_SIZE) return reject(new Error(`File ${file.name} too large`));
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve({
                name: file.name,
                type: file.type,
                base64: (reader.result as string).split(',')[1]
            });
            reader.onerror = (err) => reject(err);
        });
        try {
            if (multiple) {
                const results = await Promise.all(Array.from(files).map(processFile));
                setUploadedFiles(prev => ({ ...prev, [id]: results }));
            } else {
                const result = await processFile(files[0]);
                setUploadedFiles(prev => ({ ...prev, [id]: result }));
            }
        } catch (err: any) { alert(err.message); }
    };

    const cropToRatio = (base64: string, ratio: AspectRatio): Promise<string> => new Promise((resolve) => {
        const [targetW, targetH] = ratio.split(':').map(Number);
        const targetRatio = targetW / targetH;
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d')!;
            const originalWidth = img.width;
            const originalHeight = img.height;
            const originalRatio = originalWidth / originalHeight;
            let drawW, drawH, startX, startY;
            if (originalRatio > targetRatio) { 
                drawH = originalHeight;
                drawW = drawH * targetRatio;
                startX = (originalWidth - drawW) / 2;
                startY = 0;
            } else { 
                drawW = originalWidth;
                drawH = drawW / targetRatio;
                startX = 0;
                startY = (originalHeight - drawH) / 2;
            }
            canvas.width = drawW;
            canvas.height = drawH;
            ctx.drawImage(img, startX, startY, drawW, drawH, 0, 0, drawW, drawH);
            resolve(canvas.toDataURL('image/png'));
        };
        img.src = base64;
    });

    const handleGenerate = async () => {
        if (!selectedStyle) return alert("Pilih gaya terlebih dahulu");
        setIsGenerating(true);
        setShowRatioModal(false);
        try {
            setLoadingMsg("Sutradara AI sedang menyusun strategi visual...");
            const plan = await getCreativePlan(
                selectedStyle, 
                description, 
                uploadedFiles['productImage'] as UploadedFile,
                uploadedFiles['modelImage'] as UploadedFile,
                uploadedFiles['backgroundImage'] as UploadedFile
            );

            const images: GeneratedImage[] = [];
            for (let i = 0; i < plan.shots.length; i++) {
                setLoadingMsg(`Merender adegan ${i + 1}/${plan.shots.length} dengan kualitas tinggi...`);
                const shot = plan.shots[i];
                const rawBase64 = await generateImage(
                    shot.visualPrompt, 
                    uploadedFiles['productImage'] as UploadedFile,
                    uploadedFiles['modelImage'] as UploadedFile,
                    selectedStyle === ContentStyle.RUNWAY_MODE ? (uploadedFiles['fashionItems'] as UploadedFile[])?.[i] : undefined
                );
                
                if (rawBase64) {
                    const cropped = await cropToRatio(rawBase64, selectedAspectRatio);
                    images.push({
                        base64: cropped,
                        success: true,
                        label: `Shot ${i + 1}`,
                        cameraMovement: shot.cameraMovement,
                        videoPrompt: shot.visualPrompt
                    });
                }
            }

            setGeneratedContent({
                masterScene: plan.masterScene,
                shotPrompts: plan.shots.map((s: any) => s.visualPrompt),
                images,
                audioBlob: null
            });
        } catch (error: any) { alert("Error: " + error.message); } finally {
            setIsGenerating(false);
            setLoadingMsg("");
        }
    };

    const handleTTS = async () => {
        if (!generatedContent.masterScene?.tiktokScript) return;
        setIsGenerating(true);
        setLoadingMsg("Mensintesis suara narasi...");
        try {
            const base64 = await generateTTS(generatedContent.masterScene.tiktokScript, selectedVoice);
            if (base64) {
                const pcm = base64ToUint8Array(base64);
                const wav = pcmToWav(new Int16Array(pcm.buffer), 1, 24000);
                setGeneratedContent(prev => ({ ...prev, audioBlob: wav }));
                if (audioRef.current) audioRef.current.src = URL.createObjectURL(wav);
            }
        } catch (error: any) { alert(error.message); } finally {
            setIsGenerating(false);
            setLoadingMsg("");
        }
    };

    const downloadPrompts = () => {
        let content = `--- MASTER PRODUCTION PLAN ---\n`;
        content += `Karakter & Gaya: ${generatedContent.masterScene?.character}\n`;
        content += `Outfit: ${generatedContent.masterScene?.outfit}\n`;
        content += `Lokasi: ${generatedContent.masterScene?.location}\n`;
        content += `Skrip Iklan: ${generatedContent.masterScene?.tiktokScript}\n\n`;
        content += `--- DETAILED STORYBOARD ---\n`;
        generatedContent.images.forEach((img, i) => {
            content += `[SHOT ${i+1}]\n`;
            content += `Visual: ${img.videoPrompt}\n`;
            content += `Gerakan Kamera: ${img.cameraMovement}\n\n`;
        });
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = "Advertisan_Production_Plan.txt";
        a.click();
        URL.revokeObjectURL(url);
    };

    const downloadAllImages = async () => {
        if (isDownloading || generatedContent.images.length === 0) return;
        setIsDownloading(true);
        try {
            const zip = new JSZip();
            generatedContent.images.forEach((img, index) => {
                const base64Data = img.base64.split(',')[1];
                zip.file(`shot-${index + 1}.png`, base64Data, { base64: true });
            });
            const content = await zip.generateAsync({ type: "blob" });
            const url = URL.createObjectURL(content);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'Advertisan_Storyboard_Assets.zip';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch (error) { alert("Gagal mengunduh gambar."); } finally { setIsDownloading(false); }
    };

    return (
        <div className="min-h-screen py-8 px-4 sm:px-8 bg-gray-50">
            <header className="max-w-7xl mx-auto text-center mb-12">
                <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight">
                    Vidgen<span className="text-blue-600"> By Advertisan</span>
                </h1>
                <p className="mt-3 text-lg text-gray-600 font-medium">AI-Driven Production for High-Conversion Ads</p>
            </header>

            <main className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                <div className="space-y-6">
                    <Card>
                        <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                            <ChevronRight className="w-5 h-5 text-blue-600" />
                            1. Pilih Gaya Video
                        </h2>
                        <div className="grid grid-cols-2 gap-3">
                            {Object.entries(STORY_FLOWS).map(([id]) => (
                                <button 
                                    key={id}
                                    onClick={() => setSelectedStyle(id as ContentStyle)}
                                    className={`p-3 rounded-xl border-2 transition-all text-sm font-semibold text-left ${selectedStyle === id ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200 hover:border-gray-300'}`}
                                >
                                    {id.replace('-', ' ').toUpperCase()}
                                </button>
                            ))}
                        </div>
                    </Card>

                    {selectedStyle && (
                        <Card className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                                <Plus className="w-5 h-5 text-blue-600" />
                                2. Input Aset Utama
                            </h2>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Unggah Produk</label>
                                    <input 
                                        type="file" 
                                        className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                                        onChange={(e) => handleFileChange(e, 'productImage')}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Foto Model (Opsional)</label>
                                    <input 
                                        type="file" 
                                        className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                                        onChange={(e) => handleFileChange(e, 'modelImage')}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Poin Jual / Deskripsi</label>
                                    <textarea 
                                        rows={3}
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                        placeholder="Tulis keunggulan produk Anda di sini..."
                                    />
                                </div>
                                <Button 
                                    className="w-full mt-4" 
                                    variant="secondary"
                                    onClick={() => setShowRatioModal(true)}
                                >
                                    Rancang Produksi AI
                                </Button>
                            </div>
                        </Card>
                    )}

                    <Card>
                        <h2 className="text-xl font-bold mb-4">Resource Kreatif</h2>
                        <div className="space-y-3">
                            <a href="https://grok.com" target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 p-3 bg-gray-900 text-white rounded-xl font-bold hover:bg-black transition">
                                Grok (X.ai) <ExternalLink size={16} />
                            </a>
                            <a href="https://meta.ai" target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 p-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition">
                                Meta AI <ExternalLink size={16} />
                            </a>
                        </div>
                    </Card>
                </div>

                <div className="lg:col-span-1 space-y-6">
                    <Card className="min-h-[400px]">
                        <h2 className="text-xl font-bold mb-6 flex items-center justify-between">
                            <span className="flex items-center gap-2"><ImageIcon className="w-5 h-5 text-blue-600" /> Storyboard Produksi</span>
                            {generatedContent.images.length > 0 && (
                                <span className="text-xs bg-green-100 text-green-700 px-3 py-1 rounded-full font-bold uppercase">Ready to Production</span>
                            )}
                        </h2>
                        
                        {generatedContent.images.length === 0 ? (
                            <div className="h-64 flex flex-col items-center justify-center text-gray-400 border-2 border-dashed border-gray-100 rounded-2xl">
                                <ImageIcon size={48} className="mb-2 opacity-20" />
                                <p className="text-sm">Rencana visual akan tampil di sini</p>
                            </div>
                        ) : (
                            <div className="space-y-8">
                                {generatedContent.images.map((img, idx) => (
                                    <div key={idx} className="space-y-4 group">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-black bg-gray-900 text-white px-2 py-1 rounded">SHOT {idx + 1}</span>
                                                <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">{selectedAspectRatio}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 text-blue-600 bg-blue-50 px-2 py-1 rounded-full">
                                                <Move size={12}/>
                                                <span className="text-[10px] font-bold uppercase">Dynamic Move</span>
                                            </div>
                                        </div>
                                        
                                        <div className={`relative overflow-hidden rounded-2xl bg-gray-100 shadow-md group-hover:shadow-xl transition-all duration-500 ${selectedAspectRatio === '9:16' ? 'aspect-[9/16]' : selectedAspectRatio === '1:1' ? 'aspect-square' : 'aspect-video'}`}>
                                            <img src={img.base64} alt={img.label} className="w-full h-full object-cover group-hover:scale-105 transition duration-1000" />
                                            <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button className="p-2 bg-white/90 backdrop-blur rounded-lg shadow-sm text-gray-700 hover:text-blue-600">
                                                    <Maximize2 size={16} />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 group-hover:border-blue-200 transition-colors">
                                            <div className="flex items-start gap-3">
                                                <div className="mt-0.5 p-1.5 bg-white rounded-lg shadow-sm text-blue-600">
                                                    <Move size={16} />
                                                </div>
                                                <div>
                                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter block mb-1">Cinematography Instruction:</span>
                                                    <p className="text-xs text-gray-800 font-bold leading-relaxed italic">
                                                        "{img.cameraMovement}"
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </div>

                <div className="space-y-6">
                    <Card className="min-h-[300px]">
                        <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                            <Video className="w-5 h-5 text-blue-600" /> Narasi & Produksi
                        </h2>
                        
                        {!generatedContent.masterScene ? (
                            <div className="h-48 flex flex-col items-center justify-center text-gray-400 border-2 border-dashed border-gray-100 rounded-2xl">
                                <Video size={48} className="mb-2 opacity-20" />
                                <p className="text-sm">Naskah dan audio akan tampil di sini</p>
                            </div>
                        ) : (
                            <div className="space-y-6 animate-in fade-in zoom-in-95">
                                <div className="p-4 bg-gray-900 rounded-2xl text-white space-y-4">
                                    <div className="flex justify-between items-center">
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Global Concept</span>
                                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-[10px] text-blue-400 font-bold uppercase">Setting & Character</p>
                                        <p className="text-sm font-bold">{generatedContent.masterScene.character}</p>
                                    </div>
                                    <div className="space-y-1 pt-2 border-t border-gray-800">
                                        <p className="text-[10px] text-blue-400 font-bold uppercase">Ad Script</p>
                                        <p className="text-[11px] text-gray-300 leading-relaxed italic">"{generatedContent.masterScene.tiktokScript}"</p>
                                    </div>
                                </div>

                                <div className="p-5 bg-blue-50 rounded-2xl space-y-4 border border-blue-100">
                                    <label className="text-xs font-bold text-blue-800 uppercase flex items-center gap-2">
                                        Voice Over Talent
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <select 
                                            value={selectedVoice}
                                            onChange={(e) => setSelectedVoice(e.target.value)}
                                            className="flex-1 p-3 rounded-xl text-sm border-0 shadow-sm outline-none bg-white font-medium"
                                        >
                                            {TTS_VOICES.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                                        </select>
                                        <Button onClick={handleTTS} className="h-11 px-4 text-xs font-bold">Synthesize</Button>
                                    </div>

                                    {generatedContent.audioBlob && (
                                        <div className="flex items-center gap-3 bg-white p-3 rounded-xl shadow-sm border border-blue-100">
                                            <button 
                                                onClick={() => {
                                                    if (isPlaying) audioRef.current?.pause();
                                                    else audioRef.current?.play();
                                                    setIsPlaying(!isPlaying);
                                                }}
                                                className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white shadow-lg active:scale-95 transition-transform"
                                            >
                                                {isPlaying ? <Pause size={18} /> : <Play size={18} />}
                                            </button>
                                            <audio ref={audioRef} onEnded={() => setIsPlaying(false)} className="hidden" />
                                            <div className="flex-1">
                                                <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Audio Preview</p>
                                                <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                                                    <div className={`h-full bg-blue-600 ${isPlaying ? 'w-full transition-all duration-[20s] linear' : 'w-0'}`}></div>
                                                </div>
                                            </div>
                                            <a 
                                                href={URL.createObjectURL(generatedContent.audioBlob)} 
                                                download="Ad_Narration_Advertisan.wav"
                                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                            >
                                                <Download size={20} />
                                            </a>
                                        </div>
                                    )}
                                </div>

                                <div className="flex flex-col gap-3 pt-4">
                                    <Button variant="outline" className="w-full text-xs py-4 justify-between group" onClick={downloadPrompts}>
                                        <div className="flex items-center gap-2">
                                            <FolderOpen size={18} className="text-blue-600" /> 
                                            <span>Production Plan (.txt)</span>
                                        </div>
                                        <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
                                    </Button>
                                    <Button variant="outline" className="w-full text-xs py-4 justify-between group" onClick={downloadAllImages} disabled={isDownloading || generatedContent.images.length === 0}>
                                        <div className="flex items-center gap-2">
                                            {isDownloading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} className="text-orange-600" />}
                                            <span>Visual Assets (ZIP)</span>
                                        </div>
                                        <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </Card>
                </div>
            </main>

            {isGenerating && (
                <div className="fixed inset-0 bg-white/95 backdrop-blur-md z-[100] flex flex-col items-center justify-center p-8 text-center">
                    <div className="relative mb-10">
                        <div className="absolute inset-0 bg-blue-400/20 rounded-full animate-ping scale-[2]"></div>
                        <div className="relative bg-blue-600 rounded-full p-8 text-white shadow-2xl">
                             <Loader2 className="w-16 h-16 animate-spin" />
                        </div>
                    </div>
                    <h2 className="text-3xl font-black text-gray-900 mb-2 tracking-tight">VIRTUAL CINEMA RENDERING</h2>
                    <p className="text-gray-500 max-w-sm font-semibold leading-relaxed">{loadingMsg}</p>
                    <div className="mt-8 flex gap-2">
                        <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce delay-75"></div>
                        <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce delay-150"></div>
                        <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce delay-300"></div>
                    </div>
                </div>
            )}

            {showRatioModal && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[90] flex items-center justify-center p-4">
                    <Card className="w-full max-w-md animate-in zoom-in-95 duration-200 border-0 shadow-2xl overflow-hidden">
                        <div className="bg-gray-900 p-6 -mx-6 -mt-6 mb-8">
                            <div className="flex justify-between items-center">
                                <h2 className="text-xl font-bold text-white">Select Production Format</h2>
                                <button onClick={() => setShowRatioModal(false)} className="p-2 text-gray-400 hover:text-white rounded-full transition"><X size={24}/></button>
                            </div>
                        </div>
                        <div className="space-y-4">
                            {(['9:16', '1:1', '16:9'] as AspectRatio[]).map(ratio => (
                                <button 
                                    key={ratio}
                                    onClick={() => setSelectedAspectRatio(ratio)}
                                    className={`w-full p-5 rounded-2xl border-2 flex items-center justify-between transition-all group ${selectedAspectRatio === ratio ? 'border-blue-600 bg-blue-50 shadow-md' : 'border-gray-100 hover:border-gray-200 bg-gray-50'}`}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className={`rounded-md border-2 transition-colors ${selectedAspectRatio === ratio ? 'border-blue-600 bg-blue-100' : 'border-gray-300 bg-white'} ${ratio === '9:16' ? 'w-5 h-8' : ratio === '1:1' ? 'w-7 h-7' : 'w-8 h-5'}`}></div>
                                        <div className="text-left">
                                            <p className={`font-black ${selectedAspectRatio === ratio ? 'text-blue-700' : 'text-gray-700'}`}>{ratio}</p>
                                            <p className="text-[10px] text-gray-500 font-black uppercase tracking-widest">{ratio === '9:16' ? 'TikTok / Reels' : ratio === '1:1' ? 'Instagram Feed' : 'YouTube / TVC'}</p>
                                        </div>
                                    </div>
                                    {selectedAspectRatio === ratio && <Check className="text-blue-600 w-6 h-6 animate-in zoom-in" />}
                                </button>
                            ))}
                        </div>
                        <div className="mt-10 flex gap-4">
                            <Button variant="outline" className="flex-1 py-4 font-bold border-gray-200" onClick={() => setShowRatioModal(false)}>Cancel</Button>
                            <Button className="flex-1 py-4 font-black shadow-xl" onClick={handleGenerate}>START PRODUCTION</Button>
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
}
