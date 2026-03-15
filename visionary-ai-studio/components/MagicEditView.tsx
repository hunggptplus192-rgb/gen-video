
import React, { useState, useRef } from 'react';
import { LoadingState } from '../types';
import { editImageWithCustomKey } from '../services/geminiService';
import { LoadingSpinner } from './LoadingSpinner';
import { Wand2, Image as ImageIcon, Upload, Download, Key, AlertTriangle } from 'lucide-react';

export const MagicEditView: React.FC = () => {
  const [apiKey, setApiKey] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [instruction, setInstruction] = useState('');
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [loadingState, setLoadingState] = useState<LoadingState>(LoadingState.IDLE);
  const [error, setError] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
        setResultImage(null); // Clear previous result
        setError(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGenerate = async () => {
    if (!apiKey.trim()) {
      setError("Vui lòng nhập API Key.");
      return;
    }
    if (!selectedImage) {
        setError("Vui lòng tải ảnh lên.");
        return;
    }
    if (!instruction.trim()) {
      setError("Vui lòng nhập yêu cầu chỉnh sửa.");
      return;
    }

    setLoadingState(LoadingState.GENERATING);
    setError(null);
    setResultImage(null);

    try {
      const image = await editImageWithCustomKey(apiKey, selectedImage, instruction);
      setResultImage(image);
    } catch (e) {
      console.error(e);
      setError("Lỗi khi chỉnh sửa. Kiểm tra API Key hoặc yêu cầu của bạn.");
    } finally {
      setLoadingState(LoadingState.IDLE);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      
      {/* Warning / Info Banner */}
      <div className="bg-amber-900/20 border border-amber-700/50 p-4 rounded-xl flex items-start gap-3">
         <AlertTriangle className="text-amber-500 shrink-0 mt-0.5" size={20} />
         <div className="text-sm text-amber-200">
             <strong>Chế độ Độc Lập (Standalone):</strong> Tab này hoạt động độc lập và không liên kết với các nhân vật trong app. 
             Bạn cần nhập <strong>Google API Key</strong> riêng để sử dụng model chỉnh sửa ảnh mới nhất (Google Banana Pro).
         </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
         {/* Left Column: Inputs */}
         <div className="space-y-6">
             
             {/* API Key Input */}
             <div className="space-y-2">
                 <label className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                     <Key size={14}/> API Key (Bắt buộc)
                 </label>
                 <input 
                    type="password" 
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="Nhập Google API Key của bạn..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-sm focus:ring-2 focus:ring-pink-500 outline-none"
                 />
             </div>

             {/* Image Upload */}
             <div 
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl aspect-square flex flex-col items-center justify-center cursor-pointer transition-all relative overflow-hidden group ${selectedImage ? 'border-pink-500/50' : 'border-slate-700 hover:bg-slate-800'}`}
             >
                 {selectedImage ? (
                     <img src={selectedImage} alt="Original" className="w-full h-full object-contain p-2" />
                 ) : (
                     <div className="text-center p-6">
                         <Upload className="mx-auto h-12 w-12 text-slate-600 mb-3 group-hover:text-pink-400 transition-colors" />
                         <p className="text-slate-400 font-medium">Tải ảnh cần sửa</p>
                         <p className="text-xs text-slate-600 mt-1">JPG, PNG</p>
                     </div>
                 )}
                 <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
             </div>

             {/* Instruction */}
             <div className="space-y-2">
                 <label className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                     <Wand2 size={14}/> Yêu cầu chỉnh sửa
                 </label>
                 <textarea
                    value={instruction}
                    onChange={(e) => setInstruction(e.target.value)}
                    placeholder="VD: Thay nền bằng bãi biển hoàng hôn, thêm mũ cho nhân vật, đổi màu áo..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-sm focus:ring-2 focus:ring-pink-500 outline-none resize-none h-24"
                 />
             </div>

             <button 
                onClick={handleGenerate}
                disabled={loadingState !== LoadingState.IDLE}
                className="w-full bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white font-bold py-4 px-4 rounded-xl transition-all shadow-lg shadow-purple-900/20 disabled:opacity-50 disabled:cursor-not-allowed"
             >
                {loadingState === LoadingState.GENERATING ? "Đang xử lý với Google Banana Pro..." : "Chỉnh Sửa Ngay"}
             </button>
         </div>

         {/* Right Column: Result */}
         <div className="h-full min-h-[400px] bg-slate-900/50 border-2 border-dashed border-slate-700 rounded-3xl flex flex-col items-center justify-center relative overflow-hidden">
            {loadingState === LoadingState.GENERATING && (
                <div className="absolute inset-0 z-20 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center">
                    <LoadingSpinner text="Google Banana Pro đang vẽ..." />
                </div>
            )}

            {error && (
                 <div className="absolute top-4 left-4 right-4 text-red-400 bg-red-900/20 p-4 rounded-xl border border-red-800 text-sm text-center">
                     {error}
                 </div>
            )}

            {!resultImage && loadingState === LoadingState.IDLE && (
                <div className="text-center text-slate-500 p-8">
                    <ImageIcon size={64} className="mx-auto mb-4 opacity-20" />
                    <p className="text-lg font-medium">Kết quả sẽ hiện ở đây</p>
                </div>
            )}

            {resultImage && (
                <div className="w-full h-full p-4 flex flex-col">
                    <img src={resultImage} alt="Magic Result" className="w-full h-full object-contain rounded-xl shadow-2xl bg-black/20" />
                    <div className="mt-4 flex justify-center">
                        <a 
                            href={resultImage} 
                            download={`banana-edit-${Date.now()}.png`}
                            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white px-6 py-3 rounded-xl transition-colors font-medium shadow-lg border border-slate-700"
                        >
                            <Download size={18} /> Tải Xuống
                        </a>
                    </div>
                </div>
            )}
         </div>
      </div>
    </div>
  );
};
