import React, { useState, useRef } from 'react';
import { LoadingState } from '../types';
import { editImage } from '../services/geminiService';
import { LoadingSpinner } from './LoadingSpinner';
import { Upload, Sparkles, Image as ImageIcon } from 'lucide-react';

export const EditView: React.FC = () => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [editedImage, setEditedImage] = useState<string | null>(null);
  const [instruction, setInstruction] = useState('');
  const [loadingState, setLoadingState] = useState<LoadingState>(LoadingState.IDLE);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
        setEditedImage(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEdit = async () => {
    if (!selectedImage || !instruction.trim()) return;
    setLoadingState(LoadingState.EDITING);
    setError(null);
    try {
        // The service handles header stripping
      const result = await editImage(selectedImage, instruction);
      setEditedImage(result);
    } catch (err) {
      setError("Không thể chỉnh sửa ảnh. Hãy đảm bảo câu lệnh rõ ràng.");
    } finally {
      setLoadingState(LoadingState.IDLE);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-8">
        <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-white mb-2">Chỉnh Sửa Phép Thuật</h2>
            <p className="text-slate-400">Tải ảnh lên và dùng ngôn ngữ tự nhiên để thay đổi nó.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Input Side */}
            <div className="space-y-4">
                <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-600 rounded-xl aspect-square flex flex-col items-center justify-center cursor-pointer hover:bg-slate-800 transition-colors relative overflow-hidden group"
                >
                    {selectedImage ? (
                        <img src={selectedImage} alt="Original" className="w-full h-full object-contain" />
                    ) : (
                        <div className="text-center p-4">
                            <Upload className="mx-auto h-10 w-10 text-slate-500 mb-2 group-hover:text-indigo-400 transition-colors" />
                            <p className="text-sm text-slate-400">Nhấn để tải ảnh lên</p>
                        </div>
                    )}
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleFileChange} 
                        accept="image/jpeg, image/png" 
                        className="hidden" 
                    />
                </div>
                
                <div className="relative">
                    <input
                        type="text"
                        value={instruction}
                        onChange={(e) => setInstruction(e.target.value)}
                        placeholder="VD: 'Thêm bộ lọc cổ điển', 'Xóa người'"
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 pl-4 pr-12 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                    <div className="absolute right-2 top-2 text-slate-500">
                         <Sparkles size={20} />
                    </div>
                </div>

                <button
                    onClick={handleEdit}
                    disabled={!selectedImage || !instruction || loadingState !== LoadingState.IDLE}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-3 rounded-xl transition-colors disabled:opacity-50"
                >
                    {loadingState === LoadingState.EDITING ? "Đang chỉnh sửa..." : "Áp Dụng"}
                </button>
            </div>

            {/* Output Side */}
            <div className="border-2 border-dashed border-slate-700 bg-slate-900/30 rounded-xl aspect-square flex items-center justify-center relative overflow-hidden">
                 {loadingState === LoadingState.EDITING && (
                    <div className="absolute inset-0 bg-slate-900/80 z-10 flex items-center justify-center">
                        <LoadingSpinner text="Đang phù phép..." />
                    </div>
                 )}
                 
                 {editedImage ? (
                     <img src={editedImage} alt="Edited result" className="w-full h-full object-contain" />
                 ) : (
                     <div className="text-slate-600 text-center">
                         <ImageIcon className="mx-auto h-12 w-12 mb-2 opacity-50" />
                         <p className="text-sm">Ảnh sau chỉnh sửa sẽ hiện ở đây</p>
                     </div>
                 )}
                 {error && (
                     <div className="absolute inset-0 flex items-center justify-center p-4 text-center">
                         <p className="text-red-400 text-sm bg-slate-900/90 p-3 rounded-lg border border-red-800">{error}</p>
                     </div>
                 )}
            </div>
        </div>
      </div>
    </div>
  );
};