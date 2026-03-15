
import React, { useState } from 'react';
import { LoadingState, Character, VideoScene, ScriptStructure } from '../types';
import { generateScriptOutline, refineScript, generateVideoScenes, refineVideoScene } from '../services/geminiService';
import { LoadingSpinner } from './LoadingSpinner';
import { BookOpen, Send, Edit3, Copy, Clock, Link as LinkIcon, Clapperboard, Check, Edit2, X, Save, Download } from 'lucide-react';
import { CharacterManager } from './CharacterManager';

interface ScriptViewProps {
  characters: Character[];
  setCharacters: React.Dispatch<React.SetStateAction<Character[]>>;
  script: ScriptStructure | null;
  setScript: React.Dispatch<React.SetStateAction<ScriptStructure | null>>;
  videoScenes: VideoScene[];
  setVideoScenes: React.Dispatch<React.SetStateAction<VideoScene[]>>;
}

export const ScriptView: React.FC<ScriptViewProps> = ({ characters, setCharacters, script, setScript, videoScenes, setVideoScenes }) => {
  const [idea, setIdea] = useState('');
  const [duration, setDuration] = useState('');
  const [manualCharacterInfo, setManualCharacterInfo] = useState('');
  
  const [loadingState, setLoadingState] = useState<LoadingState>(LoadingState.IDLE);
  const [error, setError] = useState<string | null>(null);
  const [refinement, setRefinement] = useState('');
  
  const [copiedState, setCopiedState] = useState<{id: number, lang: 'en' | 'vn'} | null>(null);

  // Scene Editing State
  const [editingSceneId, setEditingSceneId] = useState<number | null>(null);
  const [sceneEditInstruction, setSceneEditInstruction] = useState('');
  const [loadingSceneId, setLoadingSceneId] = useState<number | null>(null);

  // Only use characters that have been explicitly linked
  const linkedCharacters = characters.filter(c => c.isLinked);

  const handleGenerateScript = async () => {
    if (!idea.trim()) return;
    setLoadingState(LoadingState.WRITING_SCRIPT);
    setError(null);
    setVideoScenes([]); // Reset scenes when new script generated
    try {
      // Combine manual input with locked characters from props
      let fullCharacterContext = manualCharacterInfo;
      
      if (linkedCharacters.length > 0) {
          const lockedCharsContext = linkedCharacters.map(c => 
              `LOCKED CHARACTER: ${c.name}\nDescription (VN): ${c.descriptionVn}\nDescription (EN): ${c.description}`
          ).join('\n\n');
          
          fullCharacterContext = `${fullCharacterContext}\n\n${lockedCharsContext}`.trim();
      }

      const result = await generateScriptOutline(idea, duration, fullCharacterContext);
      setScript(result);
    } catch (err) {
      setError("Không thể tạo kịch bản. Vui lòng thử lại.");
    } finally {
      setLoadingState(LoadingState.IDLE);
    }
  };

  const handleRefineScript = async () => {
    if (!script || !refinement.trim()) return;
    setLoadingState(LoadingState.WRITING_SCRIPT);
    try {
      const result = await refineScript(script, refinement);
      setScript(result);
      setRefinement('');
      setVideoScenes([]); // Reset scenes if script changes
    } catch (err) {
      setError("Không thể chỉnh sửa kịch bản.");
    } finally {
      setLoadingState(LoadingState.IDLE);
    }
  };

  const handleGenerateVideoScenes = async () => {
    if (!script) return;
    setLoadingState(LoadingState.GENERATING_SCENES);
    try {
      // Parse duration to number, default to 1 if empty or invalid
      const durationNum = duration ? parseFloat(duration) : 1;
      const scenes = await generateVideoScenes(script, linkedCharacters, durationNum);
      setVideoScenes(scenes);
    } catch (err) {
      setError("Không thể tạo phân cảnh chi tiết.");
    } finally {
      setLoadingState(LoadingState.IDLE);
    }
  };

  const handleRefineScene = async (sceneId: number) => {
      if (!sceneEditInstruction.trim()) return;
      const currentScene = videoScenes.find(s => s.sceneNumber === sceneId);
      if (!currentScene) return;

      setLoadingSceneId(sceneId);
      try {
          const updatedScene = await refineVideoScene(currentScene, sceneEditInstruction, linkedCharacters);
          setVideoScenes(prevScenes => 
              prevScenes.map(s => s.sceneNumber === sceneId ? updatedScene : s)
          );
          setEditingSceneId(null);
          setSceneEditInstruction('');
      } catch (e) {
          setError("Không thể chỉnh sửa cảnh này.");
      } finally {
          setLoadingSceneId(null);
      }
  };

  const handleDownloadScenes = () => {
    if (!videoScenes || videoScenes.length === 0) return;
    
    // Format the content as readable text instead of JSON
    let textContent = `DETAILED VIDEO SCRIPT\nTitle: ${script?.title || 'Untitled'}\n\n`;
    
    textContent += videoScenes.map(scene => 
        `SCENE ${scene.sceneNumber}\n` +
        `DESCRIPTION (VN): ${scene.visualDescriptionVn}\n` +
        `PROMPT (EN):\n${scene.strictPromptEn}\n` +
        `PROMPT (VN):\n${scene.strictPromptVn}\n`
    ).join('\n==================================================\n\n');

    const blob = new Blob([textContent], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `detailed-script-${Date.now()}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const copyScript = (lang: 'vn' | 'en') => {
    if (!script) return;
    const text = lang === 'vn' 
        ? `TIÊU ĐỀ: ${script.titleVn}\n\nMỞ ĐẦU:\n${script.openingVn}\n\nTHÂN BÀI:\n${script.bodyVn}\n\nKẾT BÀI:\n${script.conclusionVn}`
        : `TITLE: ${script.title}\n\nOPENING:\n${script.opening}\n\nBODY:\n${script.body}\n\nCONCLUSION:\n${script.conclusion}`;
    navigator.clipboard.writeText(text);
  };

  const copyScenePrompt = (text: string, id: number, lang: 'en' | 'vn') => {
    navigator.clipboard.writeText(text);
    setCopiedState({ id, lang });
    setTimeout(() => setCopiedState(null), 2000);
  };

  const renderSection = (title: string, contentEn: string, contentVn: string, borderColorClass: string) => (
    <div className="space-y-2">
        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">{title}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`bg-slate-800/50 p-4 rounded-xl text-slate-300 leading-relaxed whitespace-pre-wrap border-l-4 ${borderColorClass}`}>
                <div className="text-xs text-slate-500 font-bold mb-2 uppercase">English</div>
                {contentEn}
            </div>
            <div className={`bg-slate-800/50 p-4 rounded-xl text-slate-300 leading-relaxed whitespace-pre-wrap border-l-4 ${borderColorClass}`}>
                <div className="text-xs text-slate-500 font-bold mb-2 uppercase">Tiếng Việt</div>
                {contentVn}
            </div>
        </div>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Input & Controls (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-slate-800/50 p-6 rounded-2xl border border-slate-700 shadow-lg">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2 text-white">
              <span className="bg-green-600 p-1.5 rounded-lg"><BookOpen size={18} /></span>
              1. Ý Tưởng Kịch Bản
            </h2>
            <div className="space-y-3">
              <textarea
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                placeholder="Nhập ý tưởng: Câu chuyện về một robot tìm kiếm cảm xúc..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-slate-200 focus:ring-2 focus:ring-green-500 outline-none resize-none h-32"
              />
              
              <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2">
                 <Clock size={16} className="text-slate-400" />
                 <input 
                    type="number" 
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="Độ dài (phút) - Tùy chọn"
                    className="bg-transparent border-none text-sm text-white placeholder-slate-500 focus:ring-0 w-full"
                    min="1"
                 />
              </div>
            </div>
          </div>

          {/* Character Manager - Replaces static list */}
          <CharacterManager 
            characters={characters} 
            setCharacters={setCharacters} 
            title="2. Tạo Hình Nhân Vật" 
          />

          {/* Extra Info */}
          <div className="px-1">
             <p className="text-xs text-slate-500 mb-1">Chi tiết bổ sung (không bắt buộc):</p>
             <textarea 
                value={manualCharacterInfo}
                onChange={(e) => setManualCharacterInfo(e.target.value)}
                placeholder="Thông tin thêm về nhân vật..."
                className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-xs text-slate-300 focus:ring-1 focus:ring-slate-500 outline-none resize-none h-20"
             />
          </div>

          {/* Generate Button */}
          <button
            onClick={handleGenerateScript}
            disabled={loadingState !== LoadingState.IDLE || !idea.trim()}
            className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-4 px-4 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-green-900/20"
          >
            {loadingState === LoadingState.WRITING_SCRIPT && !script ? "Đang viết..." : "Lên Dàn Ý Kịch Bản"}
          </button>

          {/* Refinement Section (Visible only when script exists) */}
          {script && (
            <div className="bg-slate-800/50 p-6 rounded-2xl border border-slate-700 shadow-lg animate-fade-in sticky top-24">
               <h2 className="text-lg font-semibold mb-3 text-white flex items-center gap-2">
                  <span className="bg-blue-600 p-1.5 rounded-lg"><Edit3 size={16} /></span> 3. Chỉnh sửa bằng ý tưởng
               </h2>
               <div className="space-y-3">
                  <textarea 
                    value={refinement}
                    onChange={(e) => setRefinement(e.target.value)}
                    placeholder="Nhập ý tưởng chỉnh sửa (VD: Thay đổi kết thúc...)"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white focus:ring-2 focus:ring-blue-500 outline-none resize-none h-32"
                  />
                  <button 
                    onClick={handleRefineScript}
                    disabled={loadingState !== LoadingState.IDLE || !refinement.trim()}
                    className="w-full bg-blue-600 hover:bg-blue-700 py-3 rounded-xl text-white transition-colors disabled:opacity-50 flex items-center justify-center gap-2 font-medium"
                  >
                    <Send size={16} /> Phân tích & Sửa Kịch Bản
                  </button>
               </div>
            </div>
          )}
        </div>

        {/* Right: Output Display (8 cols) */}
        <div className="lg:col-span-8 bg-slate-900/50 border-2 border-dashed border-slate-700 rounded-3xl p-6 relative min-h-[500px] flex flex-col">
           {loadingState === LoadingState.WRITING_SCRIPT && (
              <div className="absolute inset-0 z-20 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center rounded-3xl">
                <LoadingSpinner text="Gemini đang phân tích và viết lại kịch bản..." />
              </div>
           )}
           
           {loadingState === LoadingState.GENERATING_SCENES && (
              <div className="absolute inset-0 z-20 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center rounded-3xl">
                <LoadingSpinner text={`Đang chia nhỏ kịch bản thành các cảnh 8-10s (Mục tiêu: ~${Math.ceil((parseFloat(duration) || 1) * 6)} cảnh)...`} />
              </div>
           )}

           {error && (
              <div className="text-red-400 text-center p-4 bg-red-900/20 rounded-xl border border-red-800/50 mb-4">
                 {error}
              </div>
           )}

           {!script && loadingState === LoadingState.IDLE && !error ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
                 <BookOpen size={48} className="mb-4 opacity-30" />
                 <p>Dàn ý kịch bản sẽ xuất hiện tại đây</p>
              </div>
           ) : script ? (
              <div className="flex-1 flex flex-col animate-fade-in space-y-8">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-800 pb-4 gap-4">
                      <div className="space-y-1">
                          <h1 className="text-2xl font-bold text-green-400">{script.titleVn}</h1>
                          <h2 className="text-sm text-slate-500 font-medium">{script.title}</h2>
                      </div>
                      <div className="flex gap-2">
                          <button onClick={() => copyScript('vn')} className="flex items-center gap-1 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 px-2 py-1.5 rounded transition-colors" title="Sao chép Tiếng Việt">
                              <Copy size={14} /> Copy VN
                          </button>
                          <button onClick={() => copyScript('en')} className="flex items-center gap-1 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 px-2 py-1.5 rounded transition-colors" title="Copy English">
                              <Copy size={14} /> Copy EN
                          </button>
                      </div>
                  </div>
                  
                  {duration && (
                      <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-800/50 w-fit px-2 py-1 rounded border border-slate-700">
                          <Clock size={12} />
                          Thời lượng dự kiến: {duration} phút
                      </div>
                  )}

                  {renderSection("1. Mở Bài (Opening)", script.opening, script.openingVn, "border-blue-500/50")}
                  {renderSection("2. Thân Bài (Body)", script.body, script.bodyVn, "border-yellow-500/50")}
                  {renderSection("3. Kết Bài (Conclusion)", script.conclusion, script.conclusionVn, "border-red-500/50")}
                  
                  {/* BUTTON TO GENERATE DETAILED SCENES */}
                  <div className="pt-8 border-t border-slate-800">
                      {!videoScenes.length ? (
                          <button 
                             onClick={handleGenerateVideoScenes}
                             className="w-full bg-slate-800 hover:bg-purple-900/30 hover:border-purple-500/50 border border-slate-700 text-purple-300 hover:text-purple-200 py-4 rounded-xl flex flex-col items-center justify-center gap-2 transition-all group"
                          >
                              <div className="flex items-center gap-2 text-lg font-semibold">
                                  <Clapperboard size={24} className="group-hover:animate-bounce" />
                                  Chi tiết kịch bản (Tạo Prompt Video)
                              </div>
                              <p className="text-xs text-slate-500">Chia nhỏ thành các cảnh 8-10s với prompt chi tiết cho AI Video (Veo, Sora...)</p>
                          </button>
                      ) : (
                          <div className="space-y-4 animate-fade-in">
                              <div className="flex items-center justify-between">
                                <h3 className="text-lg font-bold text-purple-400 flex items-center gap-2">
                                    <Clapperboard size={20} /> 
                                    4. Phân Cảnh Chi Tiết (Video Prompts)
                                </h3>
                                <button 
                                  onClick={handleDownloadScenes}
                                  className="flex items-center gap-2 bg-purple-900/30 hover:bg-purple-800/50 text-purple-300 px-3 py-1.5 rounded-lg text-xs font-bold border border-purple-500/30 transition-colors"
                                >
                                  <Download size={14} /> Tải Kịch Bản Chi Tiết (TXT)
                                </button>
                              </div>
                              <p className="text-xs text-slate-400">Mỗi cảnh dài khoảng 8-10s. Copy prompt tiếng Anh để dùng cho các mô hình tạo video.</p>
                              
                              <div className="space-y-6">
                                  {videoScenes.map((scene) => (
                                      <div key={scene.sceneNumber} className="bg-slate-950 border border-purple-900/30 rounded-xl p-4 hover:border-purple-500/50 transition-colors relative">
                                          {/* Loading Overlay for specific scene */}
                                          {loadingSceneId === scene.sceneNumber && (
                                              <div className="absolute inset-0 z-10 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center rounded-xl">
                                                  <LoadingSpinner text="Đang chỉnh sửa cảnh..." />
                                              </div>
                                          )}

                                          <div className="flex justify-between items-center mb-3 border-b border-purple-900/30 pb-2">
                                              <span className="bg-purple-900/50 text-purple-300 text-xs font-bold px-2 py-1 rounded">
                                                  Cảnh {scene.sceneNumber}
                                              </span>
                                              
                                              {/* Controls in Header */}
                                              <div className="flex items-center gap-3">
                                                  <span className="text-xs text-slate-500 italic">8-10s</span>
                                                  {editingSceneId !== scene.sceneNumber && (
                                                     <button 
                                                        onClick={() => setEditingSceneId(scene.sceneNumber)}
                                                        className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1"
                                                     >
                                                         <Edit2 size={12} /> Sửa
                                                     </button>
                                                  )}
                                              </div>
                                          </div>
                                          
                                          {/* EDIT MODE */}
                                          {editingSceneId === scene.sceneNumber ? (
                                              <div className="mb-4 bg-slate-900/80 p-3 rounded-lg border border-blue-500/50 animate-fade-in">
                                                  <textarea 
                                                      value={sceneEditInstruction}
                                                      onChange={(e) => setSceneEditInstruction(e.target.value)}
                                                      placeholder="Nhập ý tưởng sửa cảnh này (VD: Thêm nhân vật Jack vào, đổi bối cảnh sang trời mưa...)"
                                                      className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-white h-20 mb-2 focus:ring-1 focus:ring-blue-500 outline-none"
                                                  />
                                                  <div className="flex justify-end gap-2">
                                                      <button 
                                                          onClick={() => {setEditingSceneId(null); setSceneEditInstruction('');}}
                                                          className="flex items-center gap-1 px-2 py-1 text-xs text-slate-400 hover:text-white bg-slate-800 rounded"
                                                      >
                                                          <X size={12} /> Hủy
                                                      </button>
                                                      <button 
                                                          onClick={() => handleRefineScene(scene.sceneNumber)}
                                                          className="flex items-center gap-1 px-2 py-1 text-xs text-white bg-blue-600 hover:bg-blue-500 rounded"
                                                      >
                                                          <Save size={12} /> Lưu & Sửa
                                                      </button>
                                                  </div>
                                              </div>
                                          ) : (
                                               <p className="text-sm text-slate-300 mb-4 italic px-2 border-l-2 border-slate-700">
                                                  "{scene.visualDescriptionVn}"
                                              </p>
                                          )}
                                          
                                          {/* Dual Column Prompt */}
                                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                              <div className="space-y-1">
                                                  <div className="flex justify-between items-center">
                                                      <label className="text-[10px] font-bold text-slate-500 uppercase">English Prompt</label>
                                                      <button 
                                                          onClick={() => copyScenePrompt(scene.strictPromptEn, scene.sceneNumber, 'en')}
                                                          className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded transition-all ${copiedState?.id === scene.sceneNumber && copiedState.lang === 'en' ? 'bg-green-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                                                      >
                                                          {copiedState?.id === scene.sceneNumber && copiedState.lang === 'en' ? <Check size={10} className="text-white"/> : <Copy size={10} />}
                                                          Copy EN
                                                      </button>
                                                  </div>
                                                  <div className="bg-slate-900 p-3 rounded border border-slate-800 font-mono text-xs text-slate-400 leading-relaxed h-full">
                                                      {scene.strictPromptEn}
                                                  </div>
                                              </div>

                                              <div className="space-y-1">
                                                  <div className="flex justify-between items-center">
                                                      <label className="text-[10px] font-bold text-slate-500 uppercase">Tiếng Việt</label>
                                                      <button 
                                                          onClick={() => copyScenePrompt(scene.strictPromptVn, scene.sceneNumber, 'vn')}
                                                          className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded transition-all ${copiedState?.id === scene.sceneNumber && copiedState.lang === 'vn' ? 'bg-green-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                                                      >
                                                          {copiedState?.id === scene.sceneNumber && copiedState.lang === 'vn' ? <Check size={10} className="text-white"/> : <Copy size={10} />}
                                                          Copy VN
                                                      </button>
                                                  </div>
                                                  <div className="bg-slate-900 p-3 rounded border border-slate-800 font-mono text-xs text-slate-400 leading-relaxed h-full">
                                                      {scene.strictPromptVn}
                                                  </div>
                                              </div>
                                          </div>
                                      </div>
                                  ))}
                              </div>
                          </div>
                      )}
                  </div>
              </div>
           ) : null}
        </div>
      </div>
    </div>
  );
};
