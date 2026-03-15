import React, { useState, useRef } from 'react';
import { LoadingState } from '../types';
import { analyzeImage } from '../services/geminiService';
import { LoadingSpinner } from './LoadingSpinner';
import { Upload, Search, FileText } from 'lucide-react';

export const AnalyzeView: React.FC = () => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<string>('');
  const [prompt, setPrompt] = useState('');
  const [loadingState, setLoadingState] = useState<LoadingState>(LoadingState.IDLE);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
        setAnalysisResult('');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyze = async () => {
    if (!selectedImage) return;
    setLoadingState(LoadingState.ANALYZING);
    try {
      const result = await analyzeImage(selectedImage, prompt);
      setAnalysisResult(result);
    } catch (err) {
      setAnalysisResult("Lỗi khi phân tích ảnh. Vui lòng thử lại.");
    } finally {
      setLoadingState(LoadingState.IDLE);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-8 min-h-[600px]">
        <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-white mb-2">Phân Tích Hình Ảnh</h2>
            <p className="text-slate-400">Tải ảnh lên để nhận mô tả chi tiết và thông tin chi tiết.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 h-full">
            
            <div className="flex flex-col space-y-4">
                 <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 border-2 border-dashed border-slate-600 rounded-xl min-h-[300px] flex flex-col items-center justify-center cursor-pointer hover:bg-slate-800 transition-colors relative overflow-hidden group"
                >
                    {selectedImage ? (
                        <img src={selectedImage} alt="Analysis Target" className="w-full h-full object-contain" />
                    ) : (
                        <div className="text-center p-4">
                            <Upload className="mx-auto h-10 w-10 text-slate-500 mb-2 group-hover:text-indigo-400 transition-colors" />
                            <p className="text-sm text-slate-400">Tải ảnh lên</p>
                        </div>
                    )}
                    <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
                </div>
                
                <input 
                    type="text"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Câu hỏi tùy chọn: VD 'Phông chữ này là gì?'"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-sm"
                />

                <button
                    onClick={handleAnalyze}
                    disabled={!selectedImage || loadingState !== LoadingState.IDLE}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                    <Search size={18} /> {loadingState === LoadingState.ANALYZING ? "Đang phân tích..." : "Phân Tích Ngay"}
                </button>
            </div>

            <div className="bg-slate-900 rounded-xl p-6 border border-slate-700 overflow-y-auto max-h-[500px]">
                {loadingState === LoadingState.ANALYZING ? (
                    <LoadingSpinner text="Đang đọc từng pixel..." />
                ) : analysisResult ? (
                    <div className="prose prose-invert prose-sm max-w-none">
                        <div className="flex items-center gap-2 text-emerald-400 mb-4 font-semibold uppercase tracking-wider text-xs">
                            <FileText size={14} /> Kết quả phân tích
                        </div>
                        <div className="whitespace-pre-wrap text-slate-300 leading-relaxed">
                            {analysisResult}
                        </div>
                    </div>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-slate-600">
                        <FileText size={32} className="mb-2 opacity-50" />
                        <p className="text-sm">Kết quả sẽ hiện ở đây</p>
                    </div>
                )}
            </div>
        </div>
      </div>
    </div>
  );
};