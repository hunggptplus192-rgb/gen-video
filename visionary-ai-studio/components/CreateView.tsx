
import React, { useState } from 'react';
import { AspectRatio, LoadingState, Character, GeneratedImage } from '../types';
import { generatePromptFromIdea, refinePrompt, generateImage } from '../services/geminiService';
import { generateImageAndPoll } from '../services/grokService';
import { LoadingSpinner } from './LoadingSpinner';
import { Wand2, Image as ImageIcon, Send, RefreshCw, ChevronRight, CheckSquare, Square, Loader2, Sparkles } from 'lucide-react';
import { CharacterManager } from './CharacterManager';

interface CreateViewProps {
  onImageGenerated: (image: GeneratedImage) => void;
  characters: Character[];
  setCharacters: React.Dispatch<React.SetStateAction<Character[]>>;
}

export const CreateView: React.FC<CreateViewProps> = ({ onImageGenerated, characters, setCharacters }) => {
  const [idea, setIdea] = useState('');
  // Prompt State - Dual Language
  const [generatedPromptEn, setGeneratedPromptEn] = useState('');
  const [generatedPromptVn, setGeneratedPromptVn] = useState('');
  const [refinement, setRefinement] = useState('');
  
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(AspectRatio.SQUARE);
  const [loadingState, setLoadingState] = useState<LoadingState>(LoadingState.IDLE);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [useVisualReferences, setUseVisualReferences] = useState(true);

  // Grok Image Generation State
  const [grokLoading, setGrokLoading] = useState(false);
  const [grokProgress, setGrokProgress] = useState('');
  const [grokError, setGrokError] = useState<string | null>(null);

  // --- PROMPT HANDLING ---

  const handleCreatePrompt = async () => {
    if (!idea.trim()) return;
    setLoadingState(LoadingState.THINKING);
    setError(null);
    setResultImage(null);
    try {
      const { en, vn } = await generatePromptFromIdea(idea, characters);
      setGeneratedPromptEn(en);
      setGeneratedPromptVn(vn);
    } catch (err) {
      setError("Không thể tạo câu lệnh. Vui lòng thử lại.");
    } finally {
      setLoadingState(LoadingState.IDLE);
    }
  };

  const handleRefinePrompt = async () => {
    if (!generatedPromptEn || !refinement.trim()) return;
    setLoadingState(LoadingState.THINKING);
    try {
      const { en, vn } = await refinePrompt(generatedPromptEn, refinement);
      setGeneratedPromptEn(en);
      setGeneratedPromptVn(vn);
      setRefinement('');
    } catch (err) {
      setError("Không thể chỉnh sửa câu lệnh.");
    } finally {
      setLoadingState(LoadingState.IDLE);
    }
  };

  // --- IMAGE GENERATION ---

  const handleGenerateImage = async () => {
    if (!generatedPromptEn) return;
    setLoadingState(LoadingState.GENERATING);
    setError(null);
    try {
      // Prepare references if enabled and available
      const visualReferences = useVisualReferences 
        ? characters
            .filter(c => c.imagePreview)
            .map(c => ({ name: c.name, image: c.imagePreview! }))
        : [];

      const imageUrl = await generateImage(generatedPromptEn, aspectRatio, visualReferences);
      setResultImage(imageUrl);
      
      // Add to history
      onImageGenerated({
        id: Date.now().toString(),
        url: imageUrl,
        prompt: generatedPromptEn,
        aspectRatio: aspectRatio,
        timestamp: Date.now()
      });

    } catch (err) {
      setError("Không thể tạo ảnh. Có thể do giới hạn an toàn hoặc API.");
    } finally {
      setLoadingState(LoadingState.IDLE);
    }
  };

  // --- GROK IMAGE GENERATION ---
  const handleGenerateImageGrok = async () => {
    if (!generatedPromptEn) return;
    setGrokLoading(true);
    setGrokError(null);
    setGrokProgress('Đang gửi yêu cầu tạo ảnh Grok...');
    setResultImage(null);
    setError(null);

    try {
      // Collect character images as references
      const imageUrls = characters
        .filter(c => c.imagePreview)
        .map(c => c.imagePreview!);

      const urls = await generateImageAndPoll(
        {
          promptText: generatedPromptEn,
          imageUrls: imageUrls.length > 0 ? imageUrls : [],
        },
        (msg, attempt, total) => {
          const percent = Math.round((attempt / total) * 100);
          setGrokProgress(`${msg} (${percent}%)`);
        }
      );

      if (urls && urls.length > 0) {
        setResultImage(urls[0]);
        setGrokProgress('');

        // Add to history
        onImageGenerated({
          id: Date.now().toString(),
          url: urls[0],
          prompt: `[Grok] ${generatedPromptEn}`,
          aspectRatio: aspectRatio,
          timestamp: Date.now()
        });
      } else {
        setGrokError('Không nhận được ảnh từ Grok API.');
      }
    } catch (err: any) {
      setGrokError(err.message || 'Lỗi khi tạo ảnh Grok.');
      setGrokProgress('');
    } finally {
      setGrokLoading(false);
    }
  };

  const hasVisualReferences = characters.some(c => !!c.imagePreview);

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
      
      {/* Left Column: Controls */}
      <div className="space-y-6">
        
        {/* Section 0: Character Reference (Managed Component) */}
        <CharacterManager 
          characters={characters} 
          setCharacters={setCharacters} 
          title="0. Tạo Hình Nhân Vật" 
        />

        {/* Section 1: The Idea */}
        <div className="bg-slate-800/50 p-6 rounded-2xl border border-slate-700 shadow-lg">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2 text-white">
            <span className="bg-indigo-600 p-1.5 rounded-lg"><Wand2 size={18} /></span>
            1. Mô tả ảnh
          </h2>
          <div className="space-y-3">
            <label className="block text-sm text-slate-400">
                {characters.length > 0
                    ? `Mô tả hành động của ${characters.map(c => c.name).join(', ')}...` 
                    : "Mô tả bối cảnh, hành động, không gian"}
            </label>
            <textarea
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder={characters.length > 0 ? `${characters[0].name} đang chiến đấu với rồng...` : "Một thành phố tương lai..."}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none h-24 transition-all"
            />
            <button
              onClick={handleCreatePrompt}
              disabled={loadingState !== LoadingState.IDLE || !idea.trim()}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-3 px-4 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loadingState === LoadingState.THINKING && !generatedPromptEn ? (
                "Đang suy nghĩ..."
              ) : (
                <>Tạo Câu Lệnh (Prompt) <ChevronRight size={18} /></>
              )}
            </button>
          </div>
        </div>

        {/* Section 2: The Prompt (Visible after generation) */}
        {(generatedPromptEn || generatedPromptVn) && (
          <div className="bg-slate-800/50 p-6 rounded-2xl border border-slate-700 shadow-lg animate-fade-in">
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold flex items-center gap-2 text-white">
                    <span className="bg-emerald-600 p-1.5 rounded-lg"><RefreshCw size={18} /></span>
                    2. Câu Lệnh (The Prompt)
                </h2>
            </div>
            
            <div className="space-y-4">
              {/* DUAL LANGUAGE PROMPT BOXES */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                     <label className="text-xs font-bold text-emerald-400 uppercase">English</label>
                     <textarea
                        value={generatedPromptEn}
                        onChange={(e) => setGeneratedPromptEn(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-300 text-xs font-mono leading-relaxed focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none resize-none h-64"
                      />
                  </div>
                  <div className="space-y-1">
                     <label className="text-xs font-bold text-emerald-400 uppercase">Tiếng Việt</label>
                     <textarea
                        value={generatedPromptVn}
                        onChange={(e) => setGeneratedPromptVn(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-300 text-xs font-mono leading-relaxed focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none resize-none h-64"
                      />
                  </div>
              </div>

              {/* Refinement Input */}
              <div className="flex gap-2 items-center">
                <input 
                  type="text"
                  value={refinement}
                  onChange={(e) => setRefinement(e.target.value)}
                  placeholder="Sửa: 'Đổi góc máy từ trên cao', 'Thêm tuyết'..."
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                  onKeyDown={(e) => e.key === 'Enter' && handleRefinePrompt()}
                />
                <button 
                  onClick={handleRefinePrompt}
                  disabled={loadingState !== LoadingState.IDLE || !refinement.trim()}
                  className="bg-emerald-600 hover:bg-emerald-700 p-3 rounded-xl text-white transition-colors disabled:opacity-50"
                  title="Áp dụng chỉnh sửa"
                >
                  <Send size={18} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Section 3: Configuration */}
        {generatedPromptEn && (
          <div className="bg-slate-800/50 p-6 rounded-2xl border border-slate-700 shadow-lg animate-fade-in">
             <h2 className="text-xl font-semibold mb-4 flex items-center gap-2 text-white">
              <span className="bg-pink-600 p-1.5 rounded-lg"><ImageIcon size={18} /></span>
              3. Tạo Ảnh
            </h2>
            
            <div className="space-y-4">
              {/* Aspect Ratio */}
              <div>
                <label className="block text-sm text-slate-400 mb-2">Tỉ lệ khung hình</label>
                <div className="grid grid-cols-5 gap-2">
                  {Object.values(AspectRatio).map((ratio) => (
                    <button
                      key={ratio}
                      onClick={() => setAspectRatio(ratio)}
                      className={`py-2 px-1 rounded-lg text-xs font-medium transition-all border ${
                        aspectRatio === ratio
                          ? 'bg-pink-600 border-pink-500 text-white shadow-lg shadow-pink-900/20'
                          : 'bg-slate-900 border-slate-700 text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>
              
              {/* Visual Reference Toggle */}
              {hasVisualReferences && (
                  <div className="bg-slate-900/50 border border-amber-900/50 p-3 rounded-lg flex items-center justify-between">
                       <div className="flex flex-col">
                            <span className="text-sm font-medium text-white">Dùng ảnh mẫu nhân vật</span>
                            <span className="text-xs text-slate-400">Tạo ảnh sát với ảnh gốc nhất (Sử dụng Gemini 2.5)</span>
                       </div>
                       <button 
                          onClick={() => setUseVisualReferences(!useVisualReferences)}
                          className={`p-2 rounded-lg transition-colors ${useVisualReferences ? 'bg-green-600 text-white' : 'bg-slate-700 text-slate-400'}`}
                        >
                          {useVisualReferences ? <CheckSquare size={20}/> : <Square size={20}/>}
                       </button>
                  </div>
              )}

              <button
                onClick={handleGenerateImage}
                disabled={loadingState !== LoadingState.IDLE || grokLoading}
                className="w-full bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white font-bold py-4 px-4 rounded-xl transition-all shadow-lg shadow-purple-900/20 transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loadingState === LoadingState.GENERATING ? "Đang tạo ảnh (Imagen)..." : "Tạo Ảnh (Imagen)"}
              </button>

              {/* Grok Image Generation */}
              <button
                onClick={handleGenerateImageGrok}
                disabled={loadingState !== LoadingState.IDLE || grokLoading}
                className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-bold py-4 px-4 rounded-xl transition-all shadow-lg shadow-blue-900/20 transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {grokLoading ? (
                  <><Loader2 size={16} className="animate-spin" /> Đang tạo ảnh (Grok)...</>
                ) : (
                  <><Sparkles size={16} /> Tạo Ảnh (Grok AI)</>
                )}
              </button>

              {/* Grok Progress / Error */}
              {grokLoading && grokProgress && (
                <div className="flex items-center gap-2 bg-blue-900/20 border border-blue-800/50 rounded-lg p-3">
                  <Loader2 size={14} className="text-blue-400 animate-spin" />
                  <span className="text-xs text-blue-300">{grokProgress}</span>
                </div>
              )}
              {grokError && (
                <div className="text-red-400 text-xs bg-red-900/20 p-3 rounded-lg border border-red-800/50">{grokError}</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Right Column: Preview/Result */}
      <div className="flex flex-col h-full min-h-[500px]">
        <div className="flex-1 bg-slate-900/50 border-2 border-dashed border-slate-700 rounded-3xl flex items-center justify-center overflow-hidden relative">
          
          {(loadingState !== LoadingState.IDLE || grokLoading) && (
            <div className="absolute inset-0 z-20 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center">
              <LoadingSpinner text={
                loadingState === LoadingState.THINKING ? "Gemini đang viết câu lệnh (5 bước)..." : 
                loadingState === LoadingState.GENERATING ? (useVisualReferences && hasVisualReferences ? "Gemini 2.5 đang vẽ từ ảnh mẫu..." : "Imagen đang vẽ tranh...") : 
                loadingState === LoadingState.TRANSLATING ? "Đang dịch..." :
                loadingState === LoadingState.ANALYZING_CHARACTER ? "Đang phân tích nhân vật..." : 
                grokLoading ? "Grok AI đang tạo ảnh..." : "Đang xử lý..."
              } />
            </div>
          )}

          {error && (
            <div className="text-red-400 text-center p-6 bg-red-900/20 rounded-xl border border-red-800/50 max-w-md mx-4">
              <p className="font-medium mb-1">Rất tiếc!</p>
              <p className="text-sm opacity-80">{error}</p>
            </div>
          )}

          {!resultImage && loadingState === LoadingState.IDLE && !grokLoading && !error && (
            <div className="text-center text-slate-500 p-8">
              <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-600">
                <ImageIcon size={32} />
              </div>
              <p className="text-lg font-medium">Sẵn sàng sáng tạo</p>
              <p className="text-sm mt-1 opacity-60">Thêm nhân vật và ý tưởng để bắt đầu.</p>
            </div>
          )}

          {resultImage && (
             <img 
               src={resultImage} 
               alt="Generated result" 
               className="w-full h-full object-contain animate-fade-in"
             />
          )}
        </div>

        {resultImage && (
            <div className="mt-4 flex justify-end">
                <a 
                    href={resultImage} 
                    download={`visionary-ai-${Date.now()}.jpg`}
                    className="text-sm text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-2"
                >
                    Tải ảnh xuống
                </a>
            </div>
        )}
      </div>
    </div>
  );
};
