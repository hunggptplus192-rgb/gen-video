
import React, { useState, useRef, useEffect } from 'react';
import { Upload, Image as ImageIcon, Download, Clock, Scissors, AlertCircle, Wand2, Eraser, ArrowRight, Sparkles, PenTool, RefreshCw } from 'lucide-react';
import { LoadingSpinner } from './LoadingSpinner';
import { editImage, generatePoseSketch } from '../services/geminiService';

export const VideoFrameCaptureView: React.FC = () => {
  // Video Capture State
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [videoName, setVideoName] = useState<string>('');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [captureTime, setCaptureTime] = useState<string>('');
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Image Edit / Remove Logo State
  const [editImageSrc, setEditImageSrc] = useState<string | null>(null);
  const [editInstruction, setEditInstruction] = useState('');
  const [editResult, setEditResult] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Sketch Generation State
  const [sketchPrompt, setSketchPrompt] = useState('');
  const [sketchResult, setSketchResult] = useState<string | null>(null);
  const [isSketching, setIsSketching] = useState(false);
  const [sketchError, setSketchError] = useState<string | null>(null);
  
  // Sketch Refinement State
  const [sketchRefineInstruction, setSketchRefineInstruction] = useState('');
  const [isRefiningSketch, setIsRefiningSketch] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const timeInputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  // Clean up object URL on unmount
  useEffect(() => {
    return () => {
      if (videoSrc) {
        URL.revokeObjectURL(videoSrc);
      }
    };
  }, [videoSrc]);

  // --- VIDEO LOGIC ---

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (videoSrc) URL.revokeObjectURL(videoSrc);
      const url = URL.createObjectURL(file);
      setVideoSrc(url);
      setVideoName(file.name);
      setCapturedImage(null);
      setError(null);
      setCaptureTime('0');
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setVideoDuration(videoRef.current.duration);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current && document.activeElement !== timeInputRef.current) {
      setCaptureTime(videoRef.current.currentTime.toFixed(2));
    }
  };

  const handleCapture = () => {
    if (!videoRef.current || !canvasRef.current || !captureTime) {
      setError("Vui lòng nhập thời gian hợp lệ.");
      return;
    }

    const time = parseFloat(captureTime);
    if (isNaN(time) || time < 0 || time > videoDuration + 0.05) {
      setError(`Thời gian phải từ 0 đến ${videoDuration.toFixed(2)}s`);
      return;
    }

    setIsProcessing(true);
    setError(null);

    const video = videoRef.current;
    const safeTime = Math.min(time, videoDuration);

    const captureFrame = () => {
      try {
        const canvas = canvasRef.current!;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/png');
          setCapturedImage(dataUrl);
        }
      } catch (e) {
        setError("Lỗi khi chụp ảnh.");
      } finally {
        setIsProcessing(false);
      }
    };

    if (Math.abs(video.currentTime - safeTime) < 0.1) {
        captureFrame();
    } else {
        video.currentTime = safeTime;
        const onSeeked = () => {
            captureFrame();
            video.removeEventListener('seeked', onSeeked);
        };
        video.addEventListener('seeked', onSeeked, { once: true });
    }
  };

  // --- EDIT / LOGO REMOVAL LOGIC ---

  const handleEditImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setEditImageSrc(reader.result as string);
        setEditResult(null);
        setEditError(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const transferCapturedToEdit = () => {
      if (capturedImage) {
          setEditImageSrc(capturedImage);
          setEditResult(null);
          // Scroll to edit section
          document.getElementById('edit-section')?.scrollIntoView({ behavior: 'smooth' });
      }
  };

  const handleEdit = async () => {
      if (!editImageSrc || !editInstruction.trim()) {
          setEditError("Vui lòng chọn ảnh và nhập yêu cầu.");
          return;
      }

      setIsEditing(true);
      setEditError(null);
      setEditResult(null);

      try {
          const result = await editImage(editImageSrc, editInstruction);
          setEditResult(result);
      } catch (e) {
          setEditError("Lỗi khi chỉnh sửa ảnh.");
      } finally {
          setIsEditing(false);
      }
  };

  const setRemoveLogoInstruction = () => {
      setEditInstruction("Remove all logos, watermarks, and text overlays from this image. Fill in the missing areas naturally to match the background.");
  };

  // --- SKETCH GENERATION LOGIC ---

  const handleGenerateSketch = async () => {
    if (!sketchPrompt.trim()) {
      setSketchError("Vui lòng nhập mô tả tư thế.");
      return;
    }

    setIsSketching(true);
    setSketchError(null);
    setSketchResult(null);
    // Clear any previous refinement
    setSketchRefineInstruction('');

    try {
      const result = await generatePoseSketch(sketchPrompt);
      setSketchResult(result);
    } catch (e) {
      setSketchError("Lỗi khi tạo phác thảo. Vui lòng thử lại.");
    } finally {
      setIsSketching(false);
    }
  };

  const handleRefineSketch = async () => {
    if (!sketchRefineInstruction.trim()) return;
    
    setIsRefiningSketch(true);
    setSketchError(null);

    try {
      // Combine the original prompt with the new refinement instruction
      // The generatePoseSketch function uses Gemini to parse proportions, so we just feed it the combined context.
      const refinedPromptContext = `${sketchPrompt}. modification request: ${sketchRefineInstruction}`;
      
      const result = await generatePoseSketch(refinedPromptContext);
      setSketchResult(result);
      
      // Update the main prompt state to include this refinement for future edits
      setSketchPrompt(refinedPromptContext);
      setSketchRefineInstruction('');
    } catch (e) {
      setSketchError("Lỗi khi chỉnh sửa phác thảo.");
    } finally {
      setIsRefiningSketch(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-12 pb-12">
       <canvas ref={canvasRef} className="hidden" />

       {/* SECTION 1: VIDEO CAPTURE */}
       <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-6">
              <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-6">
                  <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                      <span className="bg-pink-600 p-1.5 rounded-lg"><Scissors size={18} /></span>
                      1. Tải Video & Chọn Thời Gian
                  </h2>

                  <div 
                      onClick={() => fileInputRef.current?.click()}
                      className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer transition-colors mb-6 ${videoSrc ? 'border-pink-500/30 bg-pink-900/5' : 'border-slate-600 hover:bg-slate-800 hover:border-pink-500/50'}`}
                  >
                      <Upload size={32} className={`mb-2 ${videoSrc ? 'text-pink-400' : 'text-slate-500'}`} />
                      <p className="text-sm font-medium text-slate-300">
                          {videoName || "Nhấn để tải video lên (MP4, WebM)"}
                      </p>
                      <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="video/*" className="hidden" />
                  </div>

                  {videoSrc && (
                      <div className="space-y-4 animate-fade-in">
                           <div className="rounded-lg overflow-hidden bg-black border border-slate-800 aspect-video relative">
                               <video 
                                  ref={videoRef} 
                                  src={videoSrc} 
                                  onLoadedMetadata={handleLoadedMetadata}
                                  onTimeUpdate={handleTimeUpdate}
                                  controls 
                                  className="w-full h-full object-contain"
                               />
                           </div>

                           <div className="bg-slate-900 rounded-xl p-4 border border-slate-700">
                               <label className="text-xs font-bold text-slate-400 uppercase mb-2 block flex items-center gap-2">
                                   <Clock size={14} /> Chọn giây thứ mấy để chụp?
                               </label>
                               <div className="flex gap-2">
                                   <input 
                                      ref={timeInputRef}
                                      type="number" 
                                      value={captureTime}
                                      onChange={(e) => setCaptureTime(e.target.value)}
                                      step="0.01"
                                      min="0"
                                      max={(videoDuration + 0.05).toFixed(2)}
                                      className="flex-1 bg-slate-950 border border-slate-600 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-pink-500 outline-none font-mono"
                                   />
                                   <button 
                                      onClick={handleCapture}
                                      disabled={!videoSrc || !captureTime || isProcessing}
                                      className="bg-pink-600 hover:bg-pink-500 text-white font-bold px-6 py-3 rounded-lg shadow-lg shadow-pink-900/20 transition-all disabled:opacity-50 whitespace-nowrap"
                                   >
                                      {isProcessing ? "Đang xử lý..." : "Chụp Ảnh"}
                                   </button>
                               </div>
                               {error && <p className="text-red-400 text-xs mt-2 flex items-center gap-1"><AlertCircle size={12} /> {error}</p>}
                           </div>
                      </div>
                  )}
              </div>
          </div>

          <div className="flex flex-col h-full">
              <div className="flex-1 bg-slate-900/50 border-2 border-dashed border-slate-700 rounded-3xl flex flex-col items-center justify-center relative overflow-hidden min-h-[400px]">
                  {isProcessing && (
                      <div className="absolute inset-0 z-20 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center">
                          <LoadingSpinner text="Đang trích xuất khung hình..." />
                      </div>
                  )}

                  {!capturedImage ? (
                      <div className="text-center text-slate-500 p-8">
                          <ImageIcon size={64} className="mx-auto mb-4 opacity-20" />
                          <p className="text-lg font-medium">Ảnh chụp sẽ hiện ở đây</p>
                          <p className="text-sm opacity-60 mt-1">Chất lượng gốc từ video</p>
                      </div>
                  ) : (
                      <div className="w-full h-full p-6 flex flex-col animate-fade-in">
                          <div className="flex-1 flex items-center justify-center mb-4 bg-black/20 rounded-xl overflow-hidden border border-slate-800 shadow-2xl">
                              <img src={capturedImage} alt="Captured Frame" className="max-w-full max-h-full object-contain" />
                          </div>
                          
                          <div className="flex flex-col gap-2">
                              <a 
                                  href={capturedImage} 
                                  download={`frame-${parseFloat(captureTime || '0').toFixed(2)}s.png`}
                                  className="flex items-center justify-center gap-2 bg-white text-slate-900 hover:bg-slate-200 px-8 py-3 rounded-xl font-bold transition-colors shadow-lg w-full"
                              >
                                  <Download size={20} /> Tải Ảnh Về
                              </a>
                              <button
                                  onClick={transferCapturedToEdit}
                                  className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-indigo-300 px-8 py-3 rounded-xl font-medium transition-colors border border-slate-700 w-full"
                              >
                                  <ArrowRight size={18} /> Dùng ảnh này để Xóa Logo
                              </button>
                          </div>
                      </div>
                  )}
              </div>
          </div>
       </div>

       {/* SECTION 2: REMOVE LOGO / EDIT IMAGE */}
       <div id="edit-section" className="border-t border-slate-800 pt-10">
           <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-6">
               <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                   <span className="bg-indigo-600 p-1.5 rounded-lg"><Eraser size={18} /></span>
                   2. Xóa Logo & Chỉnh Sửa Ảnh
               </h2>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                   {/* EDIT INPUT */}
                   <div className="space-y-4">
                       <div 
                           onClick={() => editInputRef.current?.click()}
                           className="border-2 border-dashed border-slate-600 hover:border-indigo-500 hover:bg-slate-800 rounded-xl h-64 flex flex-col items-center justify-center cursor-pointer relative overflow-hidden transition-all"
                       >
                           {editImageSrc ? (
                               <img src={editImageSrc} alt="To Edit" className="w-full h-full object-contain p-2" />
                           ) : (
                               <div className="text-center p-4 text-slate-500">
                                   <Upload size={24} className="mx-auto mb-2" />
                                   <p className="text-sm">Tải ảnh lên hoặc chuyển từ trên xuống</p>
                               </div>
                           )}
                           <input type="file" ref={editInputRef} onChange={handleEditImageUpload} accept="image/*" className="hidden" />
                       </div>

                       <div className="space-y-2">
                           <div className="flex justify-between items-end">
                               <label className="text-xs font-bold text-slate-400 uppercase">Yêu cầu chỉnh sửa</label>
                               <button 
                                  onClick={setRemoveLogoInstruction}
                                  className="text-[10px] bg-indigo-900/50 hover:bg-indigo-800 text-indigo-300 px-2 py-1 rounded border border-indigo-800 transition-colors"
                               >
                                  Gợi ý: Xóa Logo
                               </button>
                           </div>
                           <div className="flex gap-2">
                               <input 
                                  type="text"
                                  value={editInstruction}
                                  onChange={(e) => setEditInstruction(e.target.value)}
                                  placeholder="VD: Xóa logo ở góc phải, xóa chữ..."
                                  className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                                  onKeyDown={(e) => e.key === 'Enter' && handleEdit()}
                               />
                               <button 
                                  onClick={handleEdit}
                                  disabled={!editImageSrc || !editInstruction || isEditing}
                                  className="bg-indigo-600 hover:bg-indigo-500 text-white p-3 rounded-xl disabled:opacity-50 transition-colors"
                               >
                                  <Wand2 size={20} />
                               </button>
                           </div>
                           {editError && <p className="text-red-400 text-xs mt-1">{editError}</p>}
                       </div>
                   </div>

                   {/* EDIT OUTPUT */}
                   <div className="bg-slate-900/50 border-2 border-dashed border-slate-700 rounded-xl h-64 md:h-auto flex items-center justify-center relative overflow-hidden">
                       {isEditing && (
                           <div className="absolute inset-0 z-20 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center">
                               <LoadingSpinner text="AI đang chỉnh sửa..." />
                           </div>
                       )}
                       
                       {editResult ? (
                           <div className="w-full h-full relative group">
                               <img src={editResult} alt="Result" className="w-full h-full object-contain" />
                               <a 
                                  href={editResult}
                                  download={`edited-${Date.now()}.png`}
                                  className="absolute bottom-4 right-4 bg-white text-slate-900 px-4 py-2 rounded-lg text-sm font-bold shadow-lg opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2"
                               >
                                  <Download size={16} /> Tải Về
                               </a>
                           </div>
                       ) : (
                           <div className="text-center text-slate-600">
                               <Sparkles size={32} className="mx-auto mb-2 opacity-20" />
                               <p className="text-sm">Kết quả sẽ hiện ở đây</p>
                           </div>
                       )}
                   </div>
               </div>
           </div>
       </div>

       {/* SECTION 3: SKETCH GENERATION */}
       <div className="border-t border-slate-800 pt-10">
           <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-6">
                <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                   <span className="bg-blue-600 p-1.5 rounded-lg"><PenTool size={18} /></span>
                   3. Tạo Dáng Phác Thảo (Sketch Base)
               </h2>
               
               <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                   {/* SKETCH INPUT */}
                   <div className="space-y-4">
                        <p className="text-slate-400 text-sm">
                            Nhập mô tả tư thế hoặc hành động, AI sẽ phân tích và kiểm soát tỷ lệ cơ thể (VD: "A cao bằng vai B") để tạo ra bản phác thảo khung xương chính xác.
                        </p>
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-400 uppercase">Mô tả tư thế</label>
                            <textarea
                                value={sketchPrompt}
                                onChange={(e) => setSketchPrompt(e.target.value)}
                                placeholder="VD: A đứng cạnh B. A to gấp đôi B. A đang cúi xuống nhìn B..."
                                className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none h-32"
                            />
                        </div>
                        <button 
                            onClick={handleGenerateSketch}
                            disabled={isSketching || !sketchPrompt.trim()}
                            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                            <Wand2 size={18} /> {isSketching ? "Đang phân tích & phác thảo..." : "Tạo Phác Thảo"}
                        </button>
                        {sketchError && <p className="text-red-400 text-xs mt-1">{sketchError}</p>}
                   </div>

                   {/* SKETCH OUTPUT & REFINEMENT */}
                   <div className="flex flex-col gap-4">
                       {/* Output Display */}
                        <div className="bg-slate-900/50 border-2 border-dashed border-slate-700 rounded-xl h-64 md:h-[300px] flex items-center justify-center relative overflow-hidden">
                            {(isSketching || isRefiningSketch) && (
                                <div className="absolute inset-0 z-20 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center">
                                    <LoadingSpinner text={isRefiningSketch ? "Đang chỉnh sửa tỷ lệ..." : "Đang xử lý tỷ lệ & vẽ..."} />
                                </div>
                            )}
                            
                            {sketchResult ? (
                                <div className="w-full h-full relative group">
                                    <img src={sketchResult} alt="Sketch Result" className="w-full h-full object-contain p-2 bg-white/5" />
                                    <a 
                                        href={sketchResult}
                                        download={`sketch-${Date.now()}.png`}
                                        className="absolute bottom-4 right-4 bg-white text-slate-900 px-4 py-2 rounded-lg text-sm font-bold shadow-lg opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2"
                                    >
                                        <Download size={16} /> Tải Về
                                    </a>
                                </div>
                            ) : (
                                <div className="text-center text-slate-600">
                                    <PenTool size={32} className="mx-auto mb-2 opacity-20" />
                                    <p className="text-sm">Bản phác thảo sẽ hiện ở đây</p>
                                </div>
                            )}
                        </div>

                        {/* Refinement Input (Visible only if sketch exists) */}
                        {sketchResult && (
                            <div className="bg-slate-900 border border-blue-500/30 rounded-xl p-3 animate-fade-in">
                                <label className="text-xs font-bold text-blue-400 uppercase mb-2 flex items-center gap-2">
                                    <RefreshCw size={12} /> Chỉnh sửa phác thảo
                                </label>
                                <div className="flex gap-2">
                                    <input 
                                        type="text" 
                                        value={sketchRefineInstruction}
                                        onChange={(e) => setSketchRefineInstruction(e.target.value)}
                                        placeholder="VD: Cho B to gấp đôi, giữ nguyên tư thế..."
                                        className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-blue-500 outline-none"
                                        onKeyDown={(e) => e.key === 'Enter' && handleRefineSketch()}
                                    />
                                    <button 
                                        onClick={handleRefineSketch}
                                        disabled={isRefiningSketch || !sketchRefineInstruction.trim()}
                                        className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3 py-2 rounded-lg disabled:opacity-50 whitespace-nowrap"
                                    >
                                        Sửa
                                    </button>
                                </div>
                            </div>
                        )}
                   </div>
               </div>
           </div>
       </div>
    </div>
  );
};
