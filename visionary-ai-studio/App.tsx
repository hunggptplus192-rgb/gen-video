
import React, { useState } from 'react';
import { AppMode, GeneratedImage, Character, ScriptStructure, VideoScene } from './types';
import { CreateView } from './components/CreateView';
import { VideoView } from './components/VideoView';
import { VideoFrameCaptureView } from './components/VideoFrameCaptureView';
import { ScriptView } from './components/ScriptView';
import { CreativeView } from './components/CreativeView';
import { Palette, Wand2, ImagePlus, History, Copy, Download, Video, Scissors, Sparkles } from 'lucide-react';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.SCRIPT);
  const [history, setHistory] = useState<GeneratedImage[]>([]);
  // Lifted state for shared characters between Create and Script views
  const [characters, setCharacters] = useState<Character[]>([]);
  
  // Lifted state for Script and Scenes to share with Video View
  const [script, setScript] = useState<ScriptStructure | null>(null);
  const [videoScenes, setVideoScenes] = useState<VideoScene[]>([]);

  const handleImageGenerated = (image: GeneratedImage) => {
    setHistory(prev => [image, ...prev]);
  };

  const handleImageUpload = (file: File) => {
      const reader = new FileReader();
      reader.onload = (e) => {
          const newItem: GeneratedImage = {
              id: Date.now().toString(),
              url: e.target?.result as string,
              prompt: "Uploaded Image",
              aspectRatio: "1:1" as any,
              timestamp: Date.now()
          };
          setHistory(prev => [newItem, ...prev]);
      };
      reader.readAsDataURL(file);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    // Optional: Show a toast notification here
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 flex flex-col">
      {/* Header / Navigation */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="bg-gradient-to-tr from-indigo-500 to-purple-500 p-2 rounded-lg">
                <Palette className="text-white" size={20} />
              </div>
              <span className="font-bold text-xl tracking-tight text-white">Visionary AI</span>
            </div>

            <nav className="flex space-x-1 md:space-x-4">
               {/* KB Script Button */}
              <button
                onClick={() => setMode(AppMode.SCRIPT)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                  mode === AppMode.SCRIPT 
                    ? 'bg-slate-800 text-green-400 shadow-sm border border-green-900/50' 
                    : 'text-slate-400 hover:text-green-400 hover:bg-slate-800/50'
                }`}
              >
                <div className="border-2 border-current rounded-lg px-1 text-[10px] font-bold">KB</div>
                <span className="hidden sm:inline">Kịch Bản</span>
              </button>

              {/* Create Button */}
              <button
                onClick={() => setMode(AppMode.CREATE)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                  mode === AppMode.CREATE 
                    ? 'bg-slate-800 text-indigo-400 shadow-sm' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <Wand2 size={16} />
                <span className="hidden sm:inline">Tạo Ảnh</span>
              </button>

              {/* Video Button */}
              <button
                onClick={() => setMode(AppMode.VIDEO)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                  mode === AppMode.VIDEO 
                    ? 'bg-slate-800 text-rose-400 shadow-sm border border-rose-900/50' 
                    : 'text-slate-400 hover:text-rose-400 hover:bg-slate-800/50'
                }`}
              >
                <Video size={16} />
                <span className="hidden sm:inline">Video</span>
              </button>

              {/* Capture Button */}
              <button
                onClick={() => setMode(AppMode.CAPTURE)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                  mode === AppMode.CAPTURE 
                    ? 'bg-slate-800 text-pink-400 shadow-sm border border-pink-900/50' 
                    : 'text-slate-400 hover:text-pink-400 hover:bg-slate-800/50'
                }`}
              >
                <Scissors size={16} />
                <span className="hidden sm:inline">Cắt Ảnh</span>
              </button>

              {/* Creative Button (New) */}
              <button
                onClick={() => setMode(AppMode.CREATIVE)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                  mode === AppMode.CREATIVE 
                    ? 'bg-slate-800 text-purple-400 shadow-sm border border-purple-900/50' 
                    : 'text-slate-400 hover:text-purple-400 hover:bg-slate-800/50'
                }`}
              >
                <Sparkles size={16} />
                <span className="hidden sm:inline">Sáng Tạo</span>
              </button>
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        <div className="animate-fade-in">
            {/* Headers for modes */}
            {mode === AppMode.CREATE && (
                <div className="space-y-2 mb-6">
                    <h1 className="text-3xl font-bold text-white">Tạo từ Trí tưởng tượng</h1>
                    <p className="text-slate-400">Biến ý tưởng thô sơ thành câu lệnh chuyên nghiệp và hình ảnh tuyệt đẹp.</p>
                </div>
            )}
             {mode === AppMode.SCRIPT && (
                <div className="space-y-2 mb-6">
                    <h1 className="text-3xl font-bold text-white">Sáng Tác Kịch Bản</h1>
                    <p className="text-slate-400">Dùng Gemini 3 Pro để lên dàn ý và phát triển câu chuyện của bạn.</p>
                </div>
            )}
             {mode === AppMode.VIDEO && (
                <div className="space-y-2 mb-6">
                    <h1 className="text-3xl font-bold text-white">Video Production Board</h1>
                    <p className="text-slate-400">Kết hợp kịch bản và hình ảnh để tạo quy trình làm video chuyên nghiệp.</p>
                </div>
            )}
             {mode === AppMode.CAPTURE && (
                <div className="space-y-2 mb-6">
                    <h1 className="text-3xl font-bold text-white">Cắt Ảnh Từ Video</h1>
                    <p className="text-slate-400">Tải video lên và chụp lại khoảnh khắc yêu thích với chất lượng gốc.</p>
                </div>
            )}
            {mode === AppMode.CREATIVE && (
                <div className="space-y-2 mb-6">
                    <h1 className="text-3xl font-bold text-white">Sáng Tạo Chuyển Cảnh</h1>
                    <p className="text-slate-400">Tạo prompt video chuyển tiếp mượt mà giữa hai hình ảnh (Start/End).</p>
                </div>
            )}

            {/* Views with Persistence */}
            <div className={mode === AppMode.CREATE ? 'block' : 'hidden'}>
              <CreateView 
                onImageGenerated={handleImageGenerated} 
                characters={characters}
                setCharacters={setCharacters}
              />
            </div>
            
            <div className={mode === AppMode.SCRIPT ? 'block' : 'hidden'}>
              <ScriptView 
                characters={characters}
                setCharacters={setCharacters} 
                script={script}
                setScript={setScript}
                videoScenes={videoScenes}
                setVideoScenes={setVideoScenes}
              />
            </div>
            
            <div className={mode === AppMode.VIDEO ? 'block' : 'hidden'}>
              <VideoView 
                script={script}
                setScript={setScript}
                videoScenes={videoScenes}
                history={history}
                setVideoScenes={setVideoScenes}
                characters={characters}
                setCharacters={setCharacters}
                onImageUpload={handleImageUpload}
              />
            </div>
            
            <div className={mode === AppMode.CAPTURE ? 'block' : 'hidden'}>
              <VideoFrameCaptureView />
            </div>

            <div className={mode === AppMode.CREATIVE ? 'block' : 'hidden'}>
              <CreativeView 
                characters={characters}
                setCharacters={setCharacters}
                script={script}
              />
            </div>
        </div>

        {/* HISTORY SECTION (Only show in Create Mode) */}
        {mode === AppMode.CREATE && history.length > 0 && (
          <div className="mt-16 border-t border-slate-800 pt-8 animate-fade-in">
            <h2 className="text-xl font-semibold flex items-center gap-2 text-white mb-6">
              <History size={20} className="text-indigo-400" />
              Lịch Sử Hoạt Động
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {history.map((item) => (
                <div key={item.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row gap-4 hover:border-indigo-900/50 transition-colors">
                   {/* Thumbnail */}
                   <div className="w-full sm:w-32 h-32 shrink-0 bg-slate-950 rounded-xl overflow-hidden border border-slate-800">
                      <img src={item.url} alt="History thumbnail" className="w-full h-full object-cover" />
                   </div>
                   
                   {/* Details */}
                   <div className="flex-1 min-w-0 flex flex-col">
                      <div className="flex items-start justify-between mb-2">
                         <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-slate-500">{new Date(item.timestamp).toLocaleTimeString()}</span>
                            <span className="text-xs bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded">{item.aspectRatio}</span>
                         </div>
                         <div className="flex gap-2">
                            <button 
                              onClick={() => copyToClipboard(item.prompt)}
                              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                              title="Sao chép câu lệnh"
                            >
                              <Copy size={14} />
                            </button>
                            <a 
                              href={item.url}
                              download={`history-${item.id}.jpg`}
                              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                              title="Tải ảnh"
                            >
                              <Download size={14} />
                            </a>
                         </div>
                      </div>
                      
                      <div className="bg-slate-950/50 p-2 rounded-lg border border-slate-800/50 flex-1 overflow-y-auto max-h-32">
                          <p className="text-xs text-slate-400 whitespace-pre-wrap font-mono leading-relaxed">
                            {item.prompt}
                          </p>
                      </div>
                   </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-6 mt-auto bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 text-center text-slate-600 text-xs">
          <p>Sử dụng công nghệ Google Gemini 3 Pro, Imagen 4 & Gemini 2.5 Flash</p>
        </div>
      </footer>
    </div>
  );
};

export default App;
