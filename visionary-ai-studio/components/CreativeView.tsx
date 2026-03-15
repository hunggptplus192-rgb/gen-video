
import React, { useState, useRef } from 'react';
import { Character, LoadingState, ScriptStructure, GrokVideoConfig } from '../types';
import { generateTransitionPrompt, generateNextCreativeScene } from '../services/geminiService';
import { generateVideoAndPoll } from '../services/grokService';
import { LoadingSpinner } from './LoadingSpinner';
import { CharacterManager } from './CharacterManager';
import { Upload, ArrowRightLeft, Wand2, Copy, Check, Sparkles, BookOpen, X, PlusCircle, ArrowDown, ImagePlus, BrainCircuit, Trash2, Video, Loader2, Download, CheckCircle } from 'lucide-react';

interface CreativeViewProps {
  characters: Character[];
  setCharacters: React.Dispatch<React.SetStateAction<Character[]>>;
  script: ScriptStructure | null;
}

interface CreativeSceneResult {
    visualDescriptionVn: string;
    strictPromptEn: string;
    strictPromptVn: string;
}

export const CreativeView: React.FC<CreativeViewProps> = ({ characters, setCharacters, script }) => {
  // Initial Transition State
  const [startImage, setStartImage] = useState<string | null>(null);
  const [endImage, setEndImage] = useState<string | null>(null);
  const [userIdea, setUserIdea] = useState('');
  
  // Results History (Array of generated scenes)
  const [scenes, setScenes] = useState<CreativeSceneResult[]>([]);
  
  // Add Scene State (Next Scene)
  const [nextSceneIdea, setNextSceneIdea] = useState('');
  const [nextSceneImage, setNextSceneImage] = useState<string | null>(null);
  const [nextSceneMode, setNextSceneMode] = useState<'AUTO' | 'GUIDED'>('GUIDED');

  const [loadingState, setLoadingState] = useState<LoadingState>(LoadingState.IDLE);
  const [error, setError] = useState<string | null>(null);
  const [copiedState, setCopiedState] = useState<{index: number, lang: 'en' | 'vn'} | null>(null);

  const startInputRef = useRef<HTMLInputElement>(null);
  const endInputRef = useRef<HTMLInputElement>(null);
  const nextImageInputRef = useRef<HTMLInputElement>(null);

  // Grok Video Generation for Creative Scenes
  const [grokConfig, setGrokConfig] = useState<GrokVideoConfig>({
    aspectRatio: '16:9',
    videoLength: 6,
    resolutionName: '720p',
  });
  const [grokGeneratingIdx, setGrokGeneratingIdx] = useState<number | null>(null);
  const [grokProgress, setGrokProgress] = useState('');
  const [grokError, setGrokError] = useState<string | null>(null);
  const [grokVideoUrls, setGrokVideoUrls] = useState<Record<number, string>>({});
  const [grokExpandedIdx, setGrokExpandedIdx] = useState<number | null>(null);

  // Filter linked characters
  const linkedCharacters = characters.filter(c => c.isLinked);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'START' | 'END' | 'NEXT') => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (target === 'START') setStartImage(reader.result as string);
        else if (target === 'END') setEndImage(reader.result as string);
        else if (target === 'NEXT') setNextSceneImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = (e: React.MouseEvent, target: 'START' | 'END' | 'NEXT') => {
    e.stopPropagation();
    if (target === 'START') {
        setStartImage(null);
        if (startInputRef.current) startInputRef.current.value = '';
    } else if (target === 'END') {
        setEndImage(null);
        if (endInputRef.current) endInputRef.current.value = '';
    } else if (target === 'NEXT') {
        setNextSceneImage(null);
        if (nextImageInputRef.current) nextImageInputRef.current.value = '';
    }
  };

  const handleSwapImages = () => {
    const tempStart = startImage;
    const tempEnd = endImage;
    setStartImage(tempEnd);
    setEndImage(tempStart);
    if (startInputRef.current) startInputRef.current.value = '';
    if (endInputRef.current) endInputRef.current.value = '';
  };

  // 1. Initial Generation (Start/End Transition)
  const handleGenerateInitial = async () => {
    if (!startImage && !endImage) {
      setError("Vui lòng tải lên ít nhất 1 ảnh (Đầu hoặc Cuối).");
      return;
    }

    setLoadingState(LoadingState.GENERATING);
    setError(null);
    setScenes([]); // Reset history on new initial generation
    
    try {
      const response = await generateTransitionPrompt(
        startImage, 
        endImage, 
        linkedCharacters, 
        script, 
        userIdea,
        ""
      );
      setScenes([response]);
    } catch (err) {
      setError("Có lỗi khi tạo prompt. Vui lòng thử lại.");
    } finally {
      setLoadingState(LoadingState.IDLE);
    }
  };

  // 2. Add Next Scene (Extend Sequence)
  const handleAddNextScene = async () => {
      setLoadingState(LoadingState.GENERATING);
      setError(null);

      try {
          // Collect history
          const history = scenes.map(s => s.strictPromptEn);
          
          // Determine instruction based on mode
          const instruction = nextSceneMode === 'GUIDED' ? nextSceneIdea : "";

          const response = await generateNextCreativeScene(
              history,
              instruction,
              nextSceneImage,
              linkedCharacters,
              script
          );

          setScenes(prev => [...prev, response]);
          
          // Reset add form
          setNextSceneIdea('');
          setNextSceneImage(null);
          setNextSceneMode('GUIDED');

      } catch (err) {
          setError("Không thể thêm cảnh mới. Vui lòng thử lại.");
      } finally {
          setLoadingState(LoadingState.IDLE);
      }
  };

  const handleDeleteScene = (index: number) => {
    const newScenes = [...scenes];
    newScenes.splice(index, 1);
    setScenes(newScenes);
  };

  const copyToClipboard = (text: string, index: number, lang: 'en' | 'vn') => {
    navigator.clipboard.writeText(text);
    setCopiedState({ index, lang });
    setTimeout(() => setCopiedState(null), 2000);
  };

  // --- GROK VIDEO PER CREATIVE SCENE ---
  const handleGrokCreativeVideo = async (sceneIdx: number) => {
    const scene = scenes[sceneIdx];
    if (!scene?.strictPromptEn) {
      setGrokError('Scene chưa có prompt.');
      return;
    }
    // Use start or end image as reference
    const refImage = startImage || endImage;
    if (!refImage) {
      setGrokError('Vui lòng tải ảnh tham chiếu (ảnh Bắt đầu hoặc Kết thúc) để tạo video.');
      return;
    }

    setGrokGeneratingIdx(sceneIdx);
    setGrokError(null);
    setGrokProgress('Đang gửi yêu cầu...');

    try {
      const urls = await generateVideoAndPoll(
        {
          promptText: scene.strictPromptEn,
          imageUrl: refImage,
          aspectRatio: grokConfig.aspectRatio,
          videoLength: grokConfig.videoLength,
          resolutionName: grokConfig.resolutionName,
        },
        (msg, attempt, total) => {
          const percent = Math.round((attempt / total) * 100);
          setGrokProgress(`${msg} (${percent}%)`);
        }
      );

      if (urls && urls.length > 0) {
        setGrokVideoUrls(prev => ({ ...prev, [sceneIdx]: urls[0] }));
        setGrokProgress('');
      } else {
        setGrokError('Không nhận được video.');
      }
    } catch (err: any) {
      setGrokError(err.message || 'Lỗi tạo video Grok.');
      setGrokProgress('');
    } finally {
      setGrokGeneratingIdx(null);
    }
  };

  const getButtonText = () => {
      if (loadingState === LoadingState.GENERATING && scenes.length === 0) return <LoadingSpinner text="AI đang tạo scene đầu tiên..." />;
      if (startImage && endImage) return <><Wand2 size={20} /> Tạo Video Prompt (Chuyển Cảnh)</>;
      if (startImage) return <><Wand2 size={20} /> Tạo Video Prompt (Từ Ảnh Bắt Đầu)</>;
      if (endImage) return <><Wand2 size={20} /> Tạo Video Prompt (Đến Ảnh Kết Thúc)</>;
      return "Tải ảnh lên để bắt đầu";
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20">
      
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* LEFT COLUMN: Context & Inputs */}
        <div className="lg:col-span-4 space-y-6">
           <CharacterManager 
              characters={characters} 
              setCharacters={setCharacters} 
              title="1. Tạo Hình Nhân Vật (Liên Kết)"
              isCollapsible={true}
              defaultExpanded={false}
           />

           <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-6">
              <h2 className="text-sm font-bold text-green-400 uppercase mb-3 flex items-center gap-2">
                 <BookOpen size={16} /> 2. Kịch Bản (Liên Kết)
              </h2>
              {script ? (
                <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                    <h3 className="text-white font-medium text-sm mb-1">{script.titleVn}</h3>
                    <p className="text-xs text-slate-400 line-clamp-4 leading-relaxed">{script.bodyVn}</p>
                </div>
              ) : (
                <div className="text-center p-4 text-slate-500 text-xs italic border border-dashed border-slate-700 rounded-xl">
                    Chưa có kịch bản nào được tạo bên tab KB hoặc nhập thủ công bên tab Video.
                </div>
              )}
           </div>
        </div>

        {/* RIGHT COLUMN: Action & Result */}
        <div className="lg:col-span-8 space-y-8">
            
            {/* 3. INITIAL SETUP (Legacy/Transition Mode) */}
            <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-6">
               <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                  <span className="bg-purple-600 p-1.5 rounded-lg"><Sparkles size={18} /></span>
                  3. Bắt Đầu: Chuyển Cảnh (Transition)
               </h2>
               
               <div className="flex flex-col md:flex-row items-center gap-4 mb-6">
                   {/* Start Image */}
                   <div 
                      onClick={() => startInputRef.current?.click()}
                      className="flex-1 w-full aspect-video border-2 border-dashed border-slate-600 hover:border-purple-500 rounded-xl flex flex-col items-center justify-center cursor-pointer bg-slate-900 overflow-hidden relative group transition-colors"
                   >
                       {startImage ? (
                          <>
                            <img src={startImage} className="w-full h-full object-contain" alt="Start"/>
                            <button 
                                onClick={(e) => handleRemoveImage(e, 'START')}
                                className="absolute top-2 right-2 bg-slate-900/80 hover:bg-red-600 text-white p-1 rounded-full transition-colors shadow-md z-10 border border-slate-700"
                            >
                                <X size={14} />
                            </button>
                          </>
                       ) : (
                          <div className="text-center">
                              <Upload className="mx-auto text-slate-500 mb-2 group-hover:text-purple-400" size={24}/>
                              <span className="text-xs text-slate-400">Ảnh Bắt Đầu</span>
                          </div>
                       )}
                       <input type="file" ref={startInputRef} onChange={(e) => handleImageUpload(e, 'START')} accept="image/*" className="hidden"/>
                   </div>

                   <button onClick={handleSwapImages} className="bg-slate-700 hover:bg-slate-600 p-2 rounded-full text-slate-300 transition-colors">
                      <ArrowRightLeft size={20} />
                   </button>

                   {/* End Image */}
                   <div 
                      onClick={() => endInputRef.current?.click()}
                      className="flex-1 w-full aspect-video border-2 border-dashed border-slate-600 hover:border-purple-500 rounded-xl flex flex-col items-center justify-center cursor-pointer bg-slate-900 overflow-hidden relative group transition-colors"
                   >
                       {endImage ? (
                          <>
                            <img src={endImage} className="w-full h-full object-contain" alt="End"/>
                            <button 
                                onClick={(e) => handleRemoveImage(e, 'END')}
                                className="absolute top-2 right-2 bg-slate-900/80 hover:bg-red-600 text-white p-1 rounded-full transition-colors shadow-md z-10 border border-slate-700"
                            >
                                <X size={14} />
                            </button>
                          </>
                       ) : (
                          <div className="text-center">
                              <Upload className="mx-auto text-slate-500 mb-2 group-hover:text-purple-400" size={24}/>
                              <span className="text-xs text-slate-400">Ảnh Kết Thúc</span>
                          </div>
                       )}
                       <input type="file" ref={endInputRef} onChange={(e) => handleImageUpload(e, 'END')} accept="image/*" className="hidden"/>
                   </div>
               </div>

               <div className="space-y-4">
                  <textarea 
                     value={userIdea}
                     onChange={(e) => setUserIdea(e.target.value)}
                     placeholder="Mô tả hành động chuyển cảnh (Tùy chọn)... VD: Camera zoom chậm vào mặt nhân vật..."
                     className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white text-sm focus:ring-2 focus:ring-purple-500 outline-none h-24 resize-none"
                  />
                  {error && <p className="text-red-400 text-sm bg-red-900/20 p-3 rounded-lg border border-red-800/50">{error}</p>}
                  <button 
                     onClick={handleGenerateInitial}
                     disabled={loadingState !== LoadingState.IDLE || (!startImage && !endImage)}
                     className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold py-4 px-6 rounded-xl shadow-lg shadow-purple-900/30 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                     {getButtonText()}
                  </button>
               </div>
            </div>

            {/* 4. RESULTS STREAM */}
            <div className="space-y-12">
                
                {/* Scene Timeline */}
                {scenes.length > 0 && (
                    <div className="relative border-l-2 border-slate-700 ml-4 space-y-12 animate-fade-in">
                        {scenes.map((scene, idx) => (
                            <div key={idx} className="relative pl-8">
                                {/* Timeline Node */}
                                <div className="absolute -left-[17px] top-0 flex items-center justify-center w-9 h-9 rounded-full bg-slate-900 border-2 border-purple-500 text-purple-400 font-bold text-sm shadow-lg shadow-purple-900/50 z-10">
                                    {idx + 1}
                                </div>

                                <div className="bg-slate-900/50 border border-slate-700 rounded-2xl p-6 relative group">
                                    <div className="mb-4 pb-4 border-b border-slate-800 flex justify-between items-start">
                                        <h3 className="text-slate-300 italic text-sm pr-4">"{scene.visualDescriptionVn}"</h3>
                                        <button 
                                            onClick={() => handleDeleteScene(idx)}
                                            className="text-slate-600 hover:text-red-400 transition-colors p-1"
                                            title="Xóa cảnh này"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <div className="flex justify-between items-center">
                                                <label className="text-[10px] font-bold text-indigo-400 uppercase">English Prompt</label>
                                                <button 
                                                    onClick={() => copyToClipboard(scene.strictPromptEn, idx, 'en')}
                                                    className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded transition-all ${copiedState?.index === idx && copiedState?.lang === 'en' ? 'bg-green-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                                                >
                                                    {copiedState?.index === idx && copiedState?.lang === 'en' ? <Check size={10} className="text-white"/> : <Copy size={10} />} Copy
                                                </button>
                                            </div>
                                            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs text-slate-300 h-48 overflow-y-auto leading-relaxed custom-scrollbar">
                                                {scene.strictPromptEn}
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <div className="flex justify-between items-center">
                                                <label className="text-[10px] font-bold text-emerald-400 uppercase">Tiếng Việt</label>
                                                <button 
                                                    onClick={() => copyToClipboard(scene.strictPromptVn, idx, 'vn')}
                                                    className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded transition-all ${copiedState?.index === idx && copiedState?.lang === 'vn' ? 'bg-green-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                                                >
                                                    {copiedState?.index === idx && copiedState?.lang === 'vn' ? <Check size={10} className="text-white"/> : <Copy size={10} />} Copy
                                                </button>
                                            </div>
                                            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs text-slate-300 h-48 overflow-y-auto leading-relaxed custom-scrollbar">
                                                {scene.strictPromptVn}
                                            </div>
                                        </div>
                                    </div>
                                
                                    {/* GROK VIDEO FOR THIS SCENE */}
                                    <div className="mt-3 border-t border-slate-700 pt-3">
                                        {grokExpandedIdx !== idx ? (
                                            <button
                                                onClick={() => { setGrokExpandedIdx(idx); setGrokError(null); }}
                                                className="w-full flex items-center justify-center gap-2 py-2 bg-purple-900/20 hover:bg-purple-900/40 border border-purple-500/30 hover:border-purple-400/50 rounded-lg text-purple-300 hover:text-purple-200 text-xs font-semibold transition-all"
                                            >
                                                <Video size={14} /> 🎬 Tạo Video (Grok)
                                            </button>
                                        ) : (
                                            <div className="bg-purple-950/40 border border-purple-500/30 rounded-lg p-3 space-y-3 animate-fade-in">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-bold text-purple-300 flex items-center gap-1"><Video size={12}/>Grok Video</span>
                                                    <button onClick={() => setGrokExpandedIdx(null)} className="text-slate-500 hover:text-white"><X size={12}/></button>
                                                </div>
                                                <div className="grid grid-cols-3 gap-1">
                                                    <select value={grokConfig.aspectRatio} onChange={(e) => setGrokConfig({...grokConfig, aspectRatio: e.target.value})} className="bg-slate-900 border border-slate-700 rounded px-1 py-1 text-[10px] text-white">
                                                        <option value="16:9">16:9</option><option value="9:16">9:16</option><option value="1:1">1:1</option>
                                                    </select>
                                                    <select value={grokConfig.videoLength} onChange={(e) => setGrokConfig({...grokConfig, videoLength: parseInt(e.target.value)})} className="bg-slate-900 border border-slate-700 rounded px-1 py-1 text-[10px] text-white">
                                                        <option value={6}>6s</option><option value={10}>10s</option>
                                                    </select>
                                                    <select value={grokConfig.resolutionName} onChange={(e) => setGrokConfig({...grokConfig, resolutionName: e.target.value})} className="bg-slate-900 border border-slate-700 rounded px-1 py-1 text-[10px] text-white">
                                                        <option value="720p">720p</option><option value="480p">480p</option>
                                                    </select>
                                                </div>
                                                {grokGeneratingIdx === idx && grokProgress && (
                                                    <div className="flex items-center gap-1 text-[10px] text-purple-300"><Loader2 size={10} className="animate-spin"/>{grokProgress}</div>
                                                )}
                                                {grokError && <div className="text-red-400 text-[10px]">{grokError}</div>}
                                                <button onClick={() => handleGrokCreativeVideo(idx)} disabled={grokGeneratingIdx !== null} className="w-full bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold py-2 rounded-lg disabled:opacity-50 flex items-center justify-center gap-1">
                                                    {grokGeneratingIdx === idx ? <><Loader2 size={12} className="animate-spin"/>Processing...</> : <><Video size={12}/>Tạo Video</>}
                                                </button>
                                            </div>
                                        )}

                                        {/* Video Preview */}
                                        {grokVideoUrls[idx] && (
                                            <div className="mt-2 bg-slate-950 border border-green-500/30 rounded-lg overflow-hidden animate-fade-in">
                                                <div className="flex items-center justify-between px-2 py-1 bg-green-900/20">
                                                    <span className="text-[10px] font-bold text-green-400 flex items-center gap-1"><CheckCircle size={10}/>Video OK</span>
                                                    <a href={grokVideoUrls[idx]} download={`grok-creative-${idx+1}.mp4`} target="_blank" rel="noopener noreferrer" className="text-[10px] text-green-300 flex items-center gap-1"><Download size={10}/>Tải</a>
                                                </div>
                                                <video src={grokVideoUrls[idx]} controls className="w-full max-h-40 bg-black" preload="metadata"/>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Connector Arrow */}
                                <div className="absolute left-[13px] -bottom-8 text-slate-700">
                                    <ArrowDown size={24} />
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* ADD SCENE INTERFACE (Always Visible) */}
                <div className="relative pl-8 ml-4 border-l-2 border-slate-700 border-dashed pb-8">
                        <div className="absolute -left-[17px] top-0 flex items-center justify-center w-9 h-9 rounded-full bg-slate-800 border-2 border-slate-600 text-slate-400 z-10">
                        <PlusCircle size={18} />
                        </div>

                        <div className="ml-0 bg-slate-900 border border-purple-500/50 rounded-2xl p-6 shadow-xl shadow-purple-900/20 animate-fade-in relative">
                            {loadingState === LoadingState.GENERATING && scenes.length > 0 && (
                                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm z-20 rounded-2xl flex items-center justify-center">
                                    <LoadingSpinner text="AI đang ghi nhớ bối cảnh và viết prompt..." />
                                </div>
                            )}

                            <div className="flex justify-between items-start mb-4">
                                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                    <BrainCircuit size={20} className="text-purple-400" />
                                    {scenes.length === 0 ? "4. Thêm Cảnh Đầu Tiên" : "4. Thêm Cảnh Tiếp Theo"}
                                </h3>
                            </div>

                            <div className="flex gap-2 mb-4">
                                <button 
                                onClick={() => setNextSceneMode('GUIDED')}
                                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border ${nextSceneMode === 'GUIDED' ? 'bg-purple-600 border-purple-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
                                >
                                    Theo yêu cầu (Guided)
                                </button>
                                <button 
                                onClick={() => setNextSceneMode('AUTO')}
                                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border ${nextSceneMode === 'AUTO' ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
                                >
                                    Tự động (Auto)
                                </button>
                            </div>

                            {nextSceneMode === 'GUIDED' && (
                                <div className="space-y-4 mb-4">
                                    {/* Upload Image for next scene */}
                                        <div className="flex items-center gap-4">
                                            <div 
                                                onClick={() => nextImageInputRef.current?.click()}
                                                className="w-24 h-24 shrink-0 border-2 border-dashed border-slate-600 hover:border-purple-500 rounded-lg flex flex-col items-center justify-center cursor-pointer bg-slate-950 overflow-hidden relative"
                                                title="Tải ảnh tham chiếu cho cảnh này"
                                            >
                                                {nextSceneImage ? (
                                                    <img src={nextSceneImage} className="w-full h-full object-cover" alt="ref"/>
                                                ) : (
                                                    <ImagePlus size={20} className="text-slate-500"/>
                                                )}
                                                {nextSceneImage && <button onClick={(e) => handleRemoveImage(e, 'NEXT')} className="absolute top-0 right-0 bg-red-600 text-white p-0.5 rounded-bl"><X size={10}/></button>}
                                                <input type="file" ref={nextImageInputRef} onChange={(e) => handleImageUpload(e, 'NEXT')} accept="image/*" className="hidden"/>
                                            </div>
                                            <div className="flex-1">
                                                <textarea 
                                                    value={nextSceneIdea}
                                                    onChange={(e) => setNextSceneIdea(e.target.value)}
                                                    placeholder={scenes.length === 0 ? "Mô tả cảnh đầu tiên bạn muốn tạo..." : "Mô tả cảnh bạn muốn thêm sau đó..."}
                                                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-sm text-white focus:ring-1 focus:ring-purple-500 outline-none h-24 resize-none"
                                                />
                                            </div>
                                        </div>
                                </div>
                            )}

                            {nextSceneMode === 'AUTO' && (
                                <div className="p-4 bg-emerald-900/20 border border-emerald-900/50 rounded-lg mb-4 text-emerald-300 text-sm text-center italic">
                                    AI sẽ tự động phân tích các cảnh trước đó và viết tiếp diễn biến hợp lý nhất cho câu chuyện.
                                </div>
                            )}

                            <button 
                                onClick={handleAddNextScene}
                                disabled={loadingState !== LoadingState.IDLE}
                                className="w-full bg-slate-800 hover:bg-purple-600 text-white font-bold py-3 rounded-xl transition-colors flex items-center justify-center gap-2 border border-slate-600 hover:border-purple-500"
                            >
                                <Sparkles size={18} /> {nextSceneMode === 'AUTO' ? 'Tự Động Tạo' : 'Tạo Cảnh Này'}
                            </button>
                        </div>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};
