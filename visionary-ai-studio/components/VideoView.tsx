
import React, { useState, useRef } from 'react';
import { GeneratedImage, ScriptStructure, VideoScene, LoadingState, Character, GrokVideoConfig } from '../types';
import { generateSceneFromIdea, refineVideoScene, generateSceneFromImage, predictPrecedingScene } from '../services/geminiService';
import { generateVideoAndPoll } from '../services/grokService';
import { LoadingSpinner } from './LoadingSpinner';
import { Clapperboard, CheckCircle, Copy, Plus, Trash2, Edit2, FileJson, Sparkles, Wand2, Check, ImagePlus, Clipboard, Upload, PlayCircle, FileText, Video, Download, Settings, Loader2, X } from 'lucide-react';
import { CharacterManager } from './CharacterManager';

interface VideoViewProps {
  script: ScriptStructure | null;
  setScript: React.Dispatch<React.SetStateAction<ScriptStructure | null>>;
  videoScenes: VideoScene[];
  history: GeneratedImage[]; 
  setVideoScenes: React.Dispatch<React.SetStateAction<VideoScene[]>>;
  onImageUpload?: (file: File) => void;
  characters: Character[];
  setCharacters: React.Dispatch<React.SetStateAction<Character[]>>;
}

export const VideoView: React.FC<VideoViewProps> = ({ script, setScript, videoScenes, setVideoScenes, characters, setCharacters }) => {
  const [selectedSceneId, setSelectedSceneId] = useState<number | null>(null);
  const [copiedState, setCopiedState] = useState<string | null>(null);
  const [loadingState, setLoadingState] = useState<LoadingState>(LoadingState.IDLE);
  
  // Scene Editing / Generating State
  const [editingSceneNumber, setEditingSceneNumber] = useState<number | null>(null);
  const [predictingSceneId, setPredictingSceneId] = useState<number | null>(null); // Track which scene is triggering prediction
  const [aiInstruction, setAiInstruction] = useState('');
  const [activeMode, setActiveMode] = useState<'MANUAL' | 'AI_EDIT' | 'AI_ADD_AFTER' | null>(null);
  
  // Permanent Paste/Input State
  const [pasteContent, setPasteContent] = useState('');

  // Image for Scene Generation
  const [tempSceneImage, setTempSceneImage] = useState<string | null>(null);

  // Grok Video Generation State
  const [grokActiveSceneId, setGrokActiveSceneId] = useState<number | null>(null); // Scene currently showing Grok panel
  const [grokGeneratingSceneId, setGrokGeneratingSceneId] = useState<number | null>(null); // Scene currently generating video
  const [grokProgress, setGrokProgress] = useState<string>(''); // Polling progress message
  const [grokError, setGrokError] = useState<string | null>(null);
  const [grokConfig, setGrokConfig] = useState<GrokVideoConfig>({
    aspectRatio: '16:9',
    videoLength: 6,
    resolutionName: '720p',
  });
  // Store generated video URLs per scene
  const [grokVideoUrls, setGrokVideoUrls] = useState<Record<number, string>>({});
  // Store image for Grok video generation per scene
  const [grokSceneImages, setGrokSceneImages] = useState<Record<number, string>>({});
  
  const scriptInputRef = useRef<HTMLInputElement>(null);
  const sceneImageInputRef = useRef<HTMLInputElement>(null);

  // Filter for linked characters to be used in context
  const linkedCharacters = characters.filter(c => c.isLinked);

  // --- SCENE MANAGEMENT ---

  const handleAddScene = () => {
    const newSceneNumber = videoScenes.length > 0 ? Math.max(...videoScenes.map(s => s.sceneNumber)) + 1 : 1;
    const newScene: VideoScene = {
      sceneNumber: newSceneNumber,
      visualDescriptionVn: "Cảnh mới chưa có nội dung...",
      strictPromptEn: "Prompt will appear here...",
      strictPromptVn: "Nội dung sẽ hiện ở đây..."
    };
    setVideoScenes([...videoScenes, newScene]);
  };

  const handleDeleteScene = (sceneNumber: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setVideoScenes(videoScenes.filter(s => s.sceneNumber !== sceneNumber));
    if (selectedSceneId === sceneNumber) setSelectedSceneId(null);
  };

  // --- PASTE SCRIPT HANDLING ---

  const handleProcessPaste = () => {
    if (!pasteContent.trim()) return;

    try {
      // Try parsing as JSON first
      const parsed = JSON.parse(pasteContent);
      
      if (Array.isArray(parsed)) {
        // JSON Array -> Replace current script (Load Script)
        setVideoScenes(parsed);
      } else if (parsed.scenes && Array.isArray(parsed.scenes)) {
        setVideoScenes(parsed.scenes);
      } else {
        throw new Error("Not an array");
      }
    } catch (e) {
      // Parsing failed -> Treat as raw text for a NEW scene (Append)
      const nextSceneNum = videoScenes.length > 0 ? Math.max(...videoScenes.map(s => s.sceneNumber)) + 1 : 1;
      const newScene: VideoScene = {
        sceneNumber: nextSceneNum,
        visualDescriptionVn: pasteContent,
        strictPromptEn: "Generating...",
        strictPromptVn: "Đang tạo..."
      };
      
      // Append to existing scenes
      setVideoScenes(prev => [...prev, newScene]);
    }
    
    setPasteContent('');
  };

  // --- AI OPERATIONS ---

  const handleAiEdit = async (scene: VideoScene) => {
    if (!aiInstruction.trim()) return;
    setLoadingState(LoadingState.EDITING);
    try {
       // Passing empty string for manualCharacterContext because we now use the full character object list
       const updatedScene = await refineVideoScene(scene, aiInstruction, linkedCharacters, "");
       updatedScene.sourceImage = scene.sourceImage;
       
       setVideoScenes(videoScenes.map(s => s.sceneNumber === scene.sceneNumber ? updatedScene : s));
       cancelOperation();
    } catch (e) {
       alert("Lỗi khi chỉnh sửa AI");
    } finally {
       setLoadingState(LoadingState.IDLE);
    }
  };

  const handleAiAddAfter = async (currentScene: VideoScene) => {
     if (!aiInstruction.trim()) return;
     setLoadingState(LoadingState.GENERATING);
     try {
        let newScene: VideoScene;

        if (tempSceneImage) {
             newScene = await generateSceneFromImage(tempSceneImage, aiInstruction, currentScene.sceneNumber, currentScene, linkedCharacters, "");
             newScene.sourceImage = tempSceneImage; 
        } else {
             newScene = await generateSceneFromIdea(aiInstruction, currentScene.sceneNumber, currentScene, linkedCharacters, "");
        }

        const newScenes = [...videoScenes];
        const index = newScenes.findIndex(s => s.sceneNumber === currentScene.sceneNumber);
        
        for(let i = index + 1; i < newScenes.length; i++) {
            newScenes[i].sceneNumber += 1;
        }
        
        newScene.sceneNumber = currentScene.sceneNumber + 1;
        
        newScenes.splice(index + 1, 0, newScene);
        setVideoScenes(newScenes);
        cancelOperation();
     } catch (e) {
        console.error(e);
        alert("Lỗi khi tạo cảnh mới");
     } finally {
        setLoadingState(LoadingState.IDLE);
     }
  };

  const handlePredictBefore = async (targetScene: VideoScene, e: React.MouseEvent) => {
    e.stopPropagation();
    setPredictingSceneId(targetScene.sceneNumber); // Show loading on this card
    setLoadingState(LoadingState.GENERATING);
    try {
        const predictedScene = await predictPrecedingScene(targetScene, linkedCharacters, "");
        
        const index = videoScenes.findIndex(s => s.sceneNumber === targetScene.sceneNumber);
        if (index === -1) return;

        const newScenes = [...videoScenes];
        
        // Insert BEFORE the target scene
        newScenes.splice(index, 0, predictedScene);
        
        // Renumber all scenes
        newScenes.forEach((s, i) => s.sceneNumber = i + 1);
        
        setVideoScenes(newScenes);
    } catch (e) {
        alert("Lỗi khi dự đoán cảnh.");
    } finally {
        setLoadingState(LoadingState.IDLE);
        setPredictingSceneId(null); // Hide loading
    }
  };

  const cancelOperation = () => {
      setEditingSceneNumber(null);
      setActiveMode(null);
      setAiInstruction('');
      setTempSceneImage(null);
  };

  const openAiEdit = (sceneNumber: number, e: React.MouseEvent) => {
      e.stopPropagation();
      setEditingSceneNumber(sceneNumber);
      setActiveMode('AI_EDIT');
      setAiInstruction('');
      setTempSceneImage(null);
  };

  const openAiAddAfter = (sceneNumber: number, e: React.MouseEvent) => {
      e.stopPropagation();
      setEditingSceneNumber(sceneNumber);
      setActiveMode('AI_ADD_AFTER');
      setAiInstruction('');
      setTempSceneImage(null);
  };

  const handleSceneImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
          const reader = new FileReader();
          reader.onload = (e) => {
              setTempSceneImage(e.target?.result as string);
          };
          reader.readAsDataURL(file);
      }
  };

  const updateSceneDescription = (sceneNumber: number, text: string) => {
      setVideoScenes(videoScenes.map(s => 
        s.sceneNumber === sceneNumber ? { ...s, visualDescriptionVn: text } : s
      ));
  };

  // Helper to parse structured text script from the app
  const parseTextScript = (text: string): VideoScene[] => {
      const scenes: VideoScene[] = [];
      const cleanText = text.replace(/\r\n/g, '\n');
      const blocks = cleanText.split(/={10,}/); // Split by separator line

      blocks.forEach(block => {
          const content = block.trim();
          if (!content) return;

          const sceneNumMatch = content.match(/SCENE\s+(\d+)/);
          if (!sceneNumMatch) return;
          const sceneNumber = parseInt(sceneNumMatch[1]);

          const parts = content.split(/(?:DESCRIPTION \(VN\):|PROMPT \(EN\):|PROMPT \(VN\):)/);
          
          if (parts.length >= 4) {
              scenes.push({
                  sceneNumber: sceneNumber,
                  visualDescriptionVn: parts[1].trim(),
                  strictPromptEn: parts[2].trim(),
                  strictPromptVn: parts[3].trim()
              });
          }
      });

      return scenes;
  };

  const handleImportScript = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        
        try {
          // 1. Try parsing as JSON
          const parsed = JSON.parse(content);
          if (Array.isArray(parsed)) {
             setVideoScenes(parsed);
             return;
          } else if (parsed.scenes && Array.isArray(parsed.scenes)) {
             setVideoScenes(parsed.scenes);
             return;
          } else if (parsed.title && parsed.body) {
             // If user imported a full ScriptStructure JSON
             setScript(parsed);
             // If there are no video scenes yet, maybe we could try to generate them? 
             // For now, just load the script context.
             return;
          }
        } catch (jsonErr) {
          // 2. Not JSON, try parsing as Structured Text
          try {
             const scenes = parseTextScript(content);
             if (scenes.length > 0) {
                 setVideoScenes(scenes);
                 
                 // Construct a basic script context from the text file to link with Creative Tab
                 const titleMatch = content.match(/Title:\s*(.+)/);
                 const title = titleMatch ? titleMatch[1].trim() : "Kịch bản đã nhập (Text)";
                 const summary = scenes.map(s => s.visualDescriptionVn).join('\n');
                 
                 setScript({
                    title: title,
                    titleVn: title,
                    opening: "",
                    openingVn: "",
                    body: summary, // Using concatenated scene descriptions as the body context
                    bodyVn: summary,
                    conclusion: "",
                    conclusionVn: ""
                 });
                 return;
             }
          } catch (textErr) {
              console.error("Text parse failed", textErr);
          }
        }
        
        // 3. Fallback: Failed to parse structure
        alert("Không thể đọc file. Vui lòng tải lên file JSON hoặc file Text đúng định dạng kịch bản.");
      };
      reader.readAsText(file);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedState(id);
    setTimeout(() => setCopiedState(null), 2000);
  };

  // --- GROK VIDEO GENERATION ---

  const handleGrokImageUpload = (event: React.ChangeEvent<HTMLInputElement>, sceneNumber: number) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setGrokSceneImages(prev => ({ ...prev, [sceneNumber]: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
    // Reset the input so the same file can be re-selected
    if (event.target) event.target.value = '';
  };

  const triggerGrokImageUpload = (sceneNumber: number) => {
    const input = document.getElementById(`grok-img-input-${sceneNumber}`) as HTMLInputElement;
    if (input) input.click();
  };

  const handleGrokGenerateVideo = async (scene: VideoScene) => {
    // Get image: either uploaded Grok-specific image, or scene's source image
    const imageForGrok = grokSceneImages[scene.sceneNumber] || scene.sourceImage;
    if (!imageForGrok) {
      setGrokError('Vui lòng tải ảnh lên cho cảnh này trước khi tạo video.');
      return;
    }
    if (!scene.strictPromptEn || scene.strictPromptEn === 'Prompt will appear here...') {
      setGrokError('Cảnh này chưa có prompt. Vui lòng tạo prompt trước.');
      return;
    }

    setGrokGeneratingSceneId(scene.sceneNumber);
    setGrokError(null);
    setGrokProgress('Đang gửi yêu cầu tạo video...');

    try {
      const urls = await generateVideoAndPoll(
        {
          promptText: scene.strictPromptEn,
          imageUrl: imageForGrok,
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
        setGrokVideoUrls(prev => ({ ...prev, [scene.sceneNumber]: urls[0] }));
        setGrokProgress('');
      } else {
        setGrokError('Không nhận được video từ Grok API.');
      }
    } catch (err: any) {
      setGrokError(err.message || 'Lỗi khi tạo video Grok.');
      setGrokProgress('');
    } finally {
      setGrokGeneratingSceneId(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto min-h-[600px] flex flex-col pb-20">
      
      {/* GLOBAL CHARACTER CONTEXT (Replaced by Manager) */}
      <div className="mb-6">
        <CharacterManager 
            characters={characters} 
            setCharacters={setCharacters} 
            title="Tạo Hình Nhân Vật (Global Context)"
            isCollapsible={true}
            defaultExpanded={false}
        />
      </div>

      {/* Header Bar */}
      <div className="mb-4 bg-slate-900/50 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm backdrop-blur-sm sticky top-0 z-20">
          <div>
            <h2 className="text-lg font-bold text-rose-400 flex items-center gap-2">
              <Clapperboard size={18} /> Storyboard Phân Cảnh
            </h2>
            <p className="text-xs text-slate-500">
              {script?.titleVn || "Dự án Video Mới"} • {videoScenes.length} Cảnh
            </p>
          </div>
          
          <div className="flex gap-2">
              {/* Import Button */}
              <button 
                onClick={() => scriptInputRef.current?.click()}
                className="flex items-center gap-1 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium transition-colors border border-slate-700"
              >
                  <FileText size={14} /> Tải Kịch Bản
              </button>
              <input type="file" ref={scriptInputRef} onChange={handleImportScript} accept=".json, .txt, .md" className="hidden" />

              {/* Add Scene Button (Hidden until scenes exist) */}
              {videoScenes.length > 0 && (
                <button 
                  onClick={handleAddScene}
                  className="flex items-center gap-1 px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-medium transition-colors shadow-lg shadow-rose-900/20 border border-rose-500"
                >
                    <Plus size={14} /> Thêm Cảnh Mới
                </button>
              )}
          </div>
      </div>

      {/* PERMANENT PASTE / QUICK ADD SECTION */}
      <div className="mb-8 bg-slate-900/50 border border-slate-800 rounded-xl p-4 transition-all focus-within:border-rose-500/50 focus-within:bg-slate-900 shadow-md">
          <h3 className="text-xs font-bold text-slate-400 uppercase mb-2 flex items-center gap-2">
             <Clipboard size={14} className="text-rose-500"/> Dán Kịch Bản / Thêm Nhanh
          </h3>
          <div className="flex gap-3">
              <textarea
                 value={pasteContent}
                 onChange={(e) => setPasteContent(e.target.value)}
                 placeholder='Dán JSON/Text (để tải kịch bản) hoặc nhập mô tả cảnh (để thêm nhanh)...'
                 className="flex-1 bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs font-mono text-slate-300 focus:ring-2 focus:ring-rose-500 outline-none resize-none h-16"
              />
              <button
                 onClick={handleProcessPaste}
                 disabled={!pasteContent.trim()}
                 className="px-4 bg-slate-800 hover:bg-rose-600 hover:text-white text-slate-400 font-bold rounded-xl transition-all disabled:opacity-50 border border-slate-700 flex flex-col items-center justify-center gap-1 min-w-[80px]"
              >
                 <CheckCircle size={18} />
                 <span className="text-[10px]">OK</span>
              </button>
          </div>
      </div>

      {/* Scene Cards Container */}
      {videoScenes.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-500 bg-slate-900/20 border border-dashed border-slate-800 rounded-xl py-12">
                <Clapperboard size={48} className="mb-4 opacity-30" />
                <p className="text-sm">Chưa có cảnh nào.</p>
                <p className="text-xs mt-1">Sử dụng khung nhập liệu phía trên để thêm cảnh hoặc tải kịch bản.</p>
            </div>
      ) : (
          <div className="space-y-8">
          {videoScenes.map((scene) => {
              const isSelected = selectedSceneId === scene.sceneNumber;
              const isOperating = editingSceneNumber === scene.sceneNumber;
              const isPredicting = predictingSceneId === scene.sceneNumber;

              return (
              <div 
                  key={scene.sceneNumber}
                  onClick={() => !isOperating && setSelectedSceneId(scene.sceneNumber)}
                  className={`relative transition-all group rounded-xl border overflow-hidden ${
                  isSelected 
                      ? 'bg-slate-900 border-rose-500 ring-1 ring-rose-500/30 shadow-xl shadow-rose-900/20' 
                      : 'bg-slate-900 border-slate-800 hover:border-slate-600 shadow-md'
                  }`}
              >
                  {/* LOADING OVERLAY */}
                  {(isOperating || isPredicting) && loadingState !== LoadingState.IDLE && (
                      <div className="absolute inset-0 z-20 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center">
                          <LoadingSpinner text={
                              isPredicting ? "AI đang phân tích logic và dự đoán cảnh đầu..." :
                              activeMode === 'AI_EDIT' ? "AI Đang Chỉnh Sửa..." : 
                              "AI Đang Phân Tích Ảnh & Tạo Prompt..."
                          } />
                      </div>
                  )}

                  {/* SCENE HEADER */}
                  <div className="flex items-center justify-between px-4 py-3 bg-slate-950 border-b border-slate-800">
                        <div className="flex items-center gap-3">
                            <span className={`flex items-center justify-center w-7 h-7 rounded-lg font-bold text-sm shadow-inner ${isSelected ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-500'}`}>
                                {scene.sceneNumber}
                            </span>
                            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Phân Cảnh</span>
                        </div>
                        <button 
                          onClick={(e) => handleDeleteScene(scene.sceneNumber, e)}
                          className="text-slate-600 hover:text-red-400 p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
                          title="Xóa cảnh"
                      >
                          <Trash2 size={14} />
                      </button>
                  </div>

                  <div className="p-5">
                      {/* 1. INPUT / IDEA / IMAGE SECTION */}
                      <div className="mb-6">
                          <div className="flex items-center justify-between mb-2">
                              <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-2">
                                  <Sparkles size={12} className="text-rose-500" /> Nội dung / Ý tưởng / Ảnh
                              </label>
                              {!isOperating && (
                                  <div className="flex gap-2">
                                      <button 
                                          onClick={(e) => openAiEdit(scene.sceneNumber, e)}
                                          className="text-[10px] text-rose-300 hover:text-white flex items-center gap-1 bg-rose-950 hover:bg-rose-900 px-2.5 py-1 rounded border border-rose-900/50 transition-colors"
                                      >
                                          <Edit2 size={10} /> AI Sửa
                                      </button>
                                      
                                      {/* PREDICT BUTTON (NEXT TO EDIT) */}
                                      <button 
                                          onClick={(e) => handlePredictBefore(scene, e)}
                                          className="text-[10px] text-emerald-300 hover:text-white flex items-center gap-1 bg-emerald-950 hover:bg-emerald-900 px-2.5 py-1 rounded border border-emerald-900/50 transition-colors"
                                          title="Dự đoán cảnh trước đó (Setup)"
                                      >
                                          <Sparkles size={10} /> Dự Đoán
                                      </button>

                                      <button 
                                          onClick={(e) => openAiAddAfter(scene.sceneNumber, e)}
                                          className="text-[10px] text-indigo-300 hover:text-white flex items-center gap-1 bg-indigo-950 hover:bg-indigo-900 px-2.5 py-1 rounded border border-indigo-900/50 transition-colors"
                                      >
                                          <Plus size={10} /> Thêm Cảnh Sau
                                      </button>
                                  </div>
                              )}
                          </div>

                          {/* OPERATION AREA (ADD/EDIT) */}
                          {isOperating ? (
                              <div className="flex flex-col gap-3 bg-slate-950 border border-rose-500/50 rounded-xl p-4 animate-fade-in shadow-inner" onClick={(e) => e.stopPropagation()}>
                                  
                                  <div className="text-xs font-bold text-rose-400 mb-1">
                                      {activeMode === 'AI_EDIT' ? "Chỉnh Sửa Cảnh Hiện Tại" : "Thêm Cảnh Mới (Tiếp Theo)"}
                                  </div>

                                  {activeMode === 'AI_ADD_AFTER' && (
                                    <div className="flex items-center gap-3">
                                        <div 
                                            onClick={() => sceneImageInputRef.current?.click()}
                                            className="w-16 h-16 rounded-lg border border-dashed border-slate-700 hover:border-rose-500 flex items-center justify-center cursor-pointer bg-slate-900 overflow-hidden relative"
                                            title="Tải ảnh lên để AI tạo prompt dựa trên ảnh"
                                        >
                                            {tempSceneImage ? (
                                                <img src={tempSceneImage} alt="Ref" className="w-full h-full object-cover" />
                                            ) : (
                                                <ImagePlus size={20} className="text-slate-500" />
                                            )}
                                        </div>
                                        <input type="file" ref={sceneImageInputRef} onChange={handleSceneImageUpload} accept="image/*" className="hidden" />
                                        
                                        <div className="text-[10px] text-slate-500 flex-1">
                                            {tempSceneImage ? (
                                                <span className="text-green-400 flex items-center gap-1"><CheckCircle size={10}/> Đã chọn ảnh. AI sẽ phân tích ảnh này.</span>
                                            ) : (
                                                "Tùy chọn: Tải ảnh lên để AI tạo prompt hành động dựa trên ảnh."
                                            )}
                                        </div>
                                    </div>
                                  )}

                                  <div className="flex items-center gap-2">
                                      <Wand2 size={16} className="text-rose-500 shrink-0" />
                                      <input 
                                          autoFocus
                                          type="text" 
                                          value={aiInstruction}
                                          onChange={(e) => setAiInstruction(e.target.value)}
                                          placeholder={activeMode === 'AI_EDIT' ? "Nhập ý tưởng chỉnh sửa..." : "Nhập hành động cho cảnh tiếp theo..."}
                                          className="flex-1 bg-transparent border-none text-sm text-white focus:ring-0 placeholder-slate-600"
                                          onKeyDown={(e) => {
                                              if (e.key === 'Enter') {
                                                  if (activeMode === 'AI_EDIT') handleAiEdit(scene);
                                                  else handleAiAddAfter(scene);
                                              }
                                          }}
                                      />
                                  </div>

                                  <div className="flex justify-end gap-2 mt-1 pt-2 border-t border-rose-900/30">
                                      <button onClick={cancelOperation} className="text-xs text-slate-400 hover:text-white px-3 py-1.5 rounded hover:bg-slate-800">Hủy</button>
                                      <button onClick={() => { if (activeMode === 'AI_EDIT') handleAiEdit(scene); else handleAiAddAfter(scene); }} className="text-xs bg-rose-600 hover:bg-rose-500 text-white px-3 py-1.5 rounded shadow-sm">
                                          {activeMode === 'AI_ADD_AFTER' && tempSceneImage ? "Phân tích & Tạo" : "Thực hiện"}
                                      </button>
                                  </div>
                              </div>
                          ) : (
                              // DISPLAY AREA
                              <div className="space-y-3">
                                  <textarea
                                      value={scene.visualDescriptionVn}
                                      onChange={(e) => updateSceneDescription(scene.sceneNumber, e.target.value)}
                                      className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-rose-500 focus:ring-1 focus:ring-rose-500/20 rounded-xl p-3 text-sm text-slate-200 outline-none resize-none h-20 transition-all"
                                      placeholder="Nhập mô tả cảnh hoặc dán kịch bản..."
                                      onClick={(e) => e.stopPropagation()}
                                  />
                                  
                                  {scene.sourceImage && (
                                      <div className="flex items-center gap-3 bg-slate-950/50 border border-slate-800 rounded-xl p-2">
                                          <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-700">
                                              <img src={scene.sourceImage} alt="Source" className="w-full h-full object-cover" />
                                          </div>
                                          <div className="flex-1">
                                              <p className="text-[10px] font-bold text-slate-400 uppercase">Ảnh Nguồn (Source Image)</p>
                                              <p className="text-[10px] text-slate-500">Prompt được tạo dựa trên ảnh này.</p>
                                          </div>
                                      </div>
                                  )}
                              </div>
                          )}
                      </div>

                      {/* 2. DUAL LANGUAGE PROMPTS */}
                      <div className="bg-slate-950/50 rounded-xl border border-slate-800 p-1">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-slate-800/50 rounded-lg overflow-hidden">
                              <div className="bg-slate-950 p-4 flex flex-col gap-2">
                                  <div className="flex justify-between items-center">
                                      <label className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider">Prompt (English)</label>
                                      <button 
                                          onClick={() => copyToClipboard(scene.strictPromptEn, `en-${scene.sceneNumber}`)}
                                          className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded transition-all ${copiedState === `en-${scene.sceneNumber}` ? 'bg-green-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                                      >
                                          {copiedState === `en-${scene.sceneNumber}` ? <Check size={10} className="text-white"/> : <Copy size={10} />}
                                          Copy
                                      </button>
                                  </div>
                                  <div className="text-xs font-mono text-slate-400 leading-relaxed max-h-40 overflow-y-auto pr-1 custom-scrollbar">
                                      {scene.strictPromptEn}
                                  </div>
                              </div>

                              <div className="bg-slate-950 p-4 flex flex-col gap-2">
                                  <div className="flex justify-between items-center">
                                      <label className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">Prompt (Tiếng Việt)</label>
                                      <button 
                                          onClick={() => copyToClipboard(scene.strictPromptVn, `vn-${scene.sceneNumber}`)}
                                          className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded transition-all ${copiedState === `vn-${scene.sceneNumber}` ? 'bg-green-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                                      >
                                          {copiedState === `vn-${scene.sceneNumber}` ? <Check size={10} className="text-white"/> : <Copy size={10} />}
                                          Copy
                                      </button>
                                  </div>
                                  <div className="text-xs font-mono text-slate-400 leading-relaxed max-h-40 overflow-y-auto pr-1 custom-scrollbar">
                                      {scene.strictPromptVn || <span className="text-slate-600 italic">Chưa có bản dịch...</span>}
                                  </div>
                              </div>
                          </div>
                      </div>

                      {/* 3. GROK VIDEO GENERATION SECTION */}
                      <div className="mt-4 border-t border-slate-800 pt-4">
                          {/* Toggle Button */}
                          {grokActiveSceneId !== scene.sceneNumber ? (
                              <button
                                  onClick={(e) => { e.stopPropagation(); setGrokActiveSceneId(scene.sceneNumber); setGrokError(null); }}
                                  className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-purple-900/30 to-blue-900/30 hover:from-purple-800/40 hover:to-blue-800/40 border border-purple-500/30 hover:border-purple-400/50 rounded-xl text-purple-300 hover:text-purple-200 text-sm font-semibold transition-all"
                              >
                                  <Video size={16} /> 🎬 Tạo Video (Grok AI)
                              </button>
                          ) : (
                              <div className="bg-gradient-to-br from-purple-950/50 to-blue-950/50 border border-purple-500/40 rounded-xl p-4 space-y-4 animate-fade-in" onClick={(e) => e.stopPropagation()}>
                                  {/* Header */}
                                  <div className="flex items-center justify-between">
                                      <h4 className="text-sm font-bold text-purple-300 flex items-center gap-2">
                                          <Video size={16} /> Grok Video Generation
                                      </h4>
                                      <button onClick={() => { setGrokActiveSceneId(null); setGrokError(null); }} className="text-slate-500 hover:text-white p-1"><X size={14}/></button>
                                  </div>

                                  {/* Image Upload for Grok */}
                                  <div className="flex items-center gap-3">
                                      <div
                                          onClick={() => triggerGrokImageUpload(scene.sceneNumber)}
                                          className="w-20 h-20 rounded-lg border-2 border-dashed border-slate-600 hover:border-purple-500 flex items-center justify-center cursor-pointer bg-slate-900 overflow-hidden relative shrink-0"
                                      >
                                          {(grokSceneImages[scene.sceneNumber] || scene.sourceImage) ? (
                                              <img src={grokSceneImages[scene.sceneNumber] || scene.sourceImage} className="w-full h-full object-cover" alt="Grok ref" />
                                          ) : (
                                              <ImagePlus size={20} className="text-slate-500" />
                                          )}
                                      </div>
                                      <input type="file" id={`grok-img-input-${scene.sceneNumber}`} onChange={(e) => handleGrokImageUpload(e, scene.sceneNumber)} accept="image/*" className="hidden" />
                                      <div className="text-[10px] text-slate-400 flex-1">
                                          {(grokSceneImages[scene.sceneNumber] || scene.sourceImage) 
                                              ? <span className="text-green-400 flex items-center gap-1"><CheckCircle size={10}/>Ảnh tham chiếu đã sẵn sàng</span>
                                              : <span className="text-amber-400">⚠️ Bắt buộc: Tải ảnh tham chiếu lên</span>}
                                      </div>
                                  </div>

                                  {/* Config Panel */}
                                  <div className="grid grid-cols-3 gap-2">
                                      {/* Aspect Ratio */}
                                      <div className="space-y-1">
                                          <label className="text-[10px] text-slate-500 uppercase font-bold">Tỉ lệ</label>
                                          <select
                                              value={grokConfig.aspectRatio}
                                              onChange={(e) => setGrokConfig({...grokConfig, aspectRatio: e.target.value})}
                                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:ring-1 focus:ring-purple-500 outline-none"
                                          >
                                              <option value="16:9">16:9</option>
                                              <option value="9:16">9:16</option>
                                              <option value="1:1">1:1</option>
                                              <option value="2:3">2:3</option>
                                              <option value="3:2">3:2</option>
                                          </select>
                                      </div>
                                      {/* Video Length */}
                                      <div className="space-y-1">
                                          <label className="text-[10px] text-slate-500 uppercase font-bold">Độ dài</label>
                                          <select
                                              value={grokConfig.videoLength}
                                              onChange={(e) => setGrokConfig({...grokConfig, videoLength: parseInt(e.target.value)})}
                                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:ring-1 focus:ring-purple-500 outline-none"
                                          >
                                              <option value={6}>6 giây</option>
                                              <option value={10}>10 giây</option>
                                          </select>
                                      </div>
                                      {/* Resolution */}
                                      <div className="space-y-1">
                                          <label className="text-[10px] text-slate-500 uppercase font-bold">Chất lượng</label>
                                          <select
                                              value={grokConfig.resolutionName}
                                              onChange={(e) => setGrokConfig({...grokConfig, resolutionName: e.target.value})}
                                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:ring-1 focus:ring-purple-500 outline-none"
                                          >
                                              <option value="720p">720p</option>
                                              <option value="480p">480p</option>
                                          </select>
                                      </div>
                                  </div>

                                  {/* Progress / Error */}
                                  {grokGeneratingSceneId === scene.sceneNumber && grokProgress && (
                                      <div className="flex items-center gap-2 bg-purple-900/20 border border-purple-800/50 rounded-lg p-3">
                                          <Loader2 size={14} className="text-purple-400 animate-spin" />
                                          <span className="text-xs text-purple-300">{grokProgress}</span>
                                      </div>
                                  )}
                                  {grokError && (
                                      <div className="text-red-400 text-xs bg-red-900/20 p-3 rounded-lg border border-red-800/50">{grokError}</div>
                                  )}

                                  {/* Generate Button */}
                                  <button
                                      onClick={() => handleGrokGenerateVideo(scene)}
                                      disabled={grokGeneratingSceneId !== null}
                                      className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-bold py-3 rounded-xl shadow-lg shadow-purple-900/30 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                                  >
                                      {grokGeneratingSceneId === scene.sceneNumber ? (
                                          <><Loader2 size={16} className="animate-spin" /> Đang tạo video...</>
                                      ) : (
                                          <><Video size={16} /> Tạo Video Grok</>
                                      )}
                                  </button>
                              </div>
                          )}

                          {/* Generated Video Preview */}
                          {grokVideoUrls[scene.sceneNumber] && (
                              <div className="mt-4 bg-slate-950 border border-green-500/30 rounded-xl overflow-hidden animate-fade-in">
                                  <div className="flex items-center justify-between px-3 py-2 bg-green-900/20 border-b border-green-500/30">
                                      <span className="text-xs font-bold text-green-400 flex items-center gap-1">
                                          <CheckCircle size={12}/> Video đã tạo thành công!
                                      </span>
                                      <a
                                          href={grokVideoUrls[scene.sceneNumber]}
                                          download={`grok-scene-${scene.sceneNumber}.mp4`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-xs text-green-300 hover:text-white flex items-center gap-1 bg-green-900/30 hover:bg-green-800/50 px-2 py-1 rounded transition-colors"
                                      >
                                          <Download size={12}/> Tải về
                                      </a>
                                  </div>
                                  <div className="p-2">
                                      <video
                                          src={grokVideoUrls[scene.sceneNumber]}
                                          controls
                                          className="w-full rounded-lg max-h-60 bg-black"
                                          preload="metadata"
                                      />
                                  </div>
                              </div>
                          )}
                      </div>
                  </div>
              </div>
              );
          })}
          </div>
      )}
    </div>
  );
};
