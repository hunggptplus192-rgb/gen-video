
import React, { useState, useRef } from 'react';
import { Character, LoadingState } from '../types';
import { analyzeCharacterFeatures, refineCharacterDescription, refineCharacterDescriptionWithInstruction } from '../services/geminiService';
import { LoadingSpinner } from './LoadingSpinner';
import { Users, CheckSquare, User, Lock, Link as LinkIcon, Unlink, Check, Copy, ChevronUp, ChevronDown, Edit2, Trash2, Plus, X, Upload, ClipboardPaste, Tag } from 'lucide-react';

interface CharacterManagerProps {
  characters: Character[];
  setCharacters: React.Dispatch<React.SetStateAction<Character[]>>;
  title?: string;
  isCollapsible?: boolean;
  defaultExpanded?: boolean;
}

export const CharacterManager: React.FC<CharacterManagerProps> = ({ 
  characters, 
  setCharacters, 
  title = "Tạo Hình Nhân Vật",
  isCollapsible = false,
  defaultExpanded = true
}) => {
  // Local Loading State
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // View State
  const [isMainExpanded, setIsMainExpanded] = useState(defaultExpanded);
  const [expandedCharIds, setExpandedCharIds] = useState<Set<string>>(new Set());
  const [copiedState, setCopiedState] = useState<{id: string, lang: 'en' | 'vn'} | null>(null);

  // Add/Edit State
  const [isAddingCharacter, setIsAddingCharacter] = useState(false);
  const [characterInputMode, setCharacterInputMode] = useState<'IMAGE' | 'TEXT' | 'PASTE'>('IMAGE');
  
  // Temp Data for New Character
  const [tempCharacterImage, setTempCharacterImage] = useState<string | null>(null);
  const [tempRawCharacterText, setTempRawCharacterText] = useState('');
  const [tempCharacterDescriptionEn, setTempCharacterDescriptionEn] = useState<string>('');
  const [tempCharacterDescriptionVn, setTempCharacterDescriptionVn] = useState<string>('');
  const [tempCharacterName, setTempCharacterName] = useState<string>('');
  
  // Editing Existing Character
  const [editingCharacterId, setEditingCharacterId] = useState<string | null>(null);
  const [characterEditInstruction, setCharacterEditInstruction] = useState('');

  const charInputRef = useRef<HTMLInputElement>(null);

  // --- HELPERS ---
  const toggleExpandChar = (id: string) => {
    const newSet = new Set(expandedCharIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setExpandedCharIds(newSet);
  };

  const copyText = (text: string, id: string, lang: 'en' | 'vn') => {
    navigator.clipboard.writeText(text);
    setCopiedState({ id, lang });
    setTimeout(() => setCopiedState(null), 2000);
  };

  // --- LOGIC ---

  const handleCharacterUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setIsLoading(true);
      setError(null);
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        setTempCharacterImage(base64);
        try {
          const { en, vn } = await analyzeCharacterFeatures(base64);
          setTempCharacterDescriptionEn(en);
          setTempCharacterDescriptionVn(vn);
        } catch (e) {
          setError("Không thể phân tích nhân vật.");
          setTempCharacterImage(null);
        } finally {
          setIsLoading(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCharacterTextAnalyze = async () => {
    if (!tempRawCharacterText.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const { en, vn } = await refineCharacterDescription(tempRawCharacterText);
      setTempCharacterDescriptionEn(en);
      setTempCharacterDescriptionVn(vn);
    } catch (e) {
      setError("Không thể tạo mô tả nhân vật.");
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasteDirectly = () => {
    if (!tempRawCharacterText.trim()) return;
    setTempCharacterDescriptionEn(tempRawCharacterText);
    setTempCharacterDescriptionVn(tempRawCharacterText);
  };

  const saveCharacter = () => {
    if (!tempCharacterDescriptionEn) return;
    
    const newCharacter: Character = {
      id: Date.now().toString(),
      name: tempCharacterName || `Nhân vật ${characters.length + 1}`,
      description: tempCharacterDescriptionEn,
      descriptionVn: tempCharacterDescriptionVn,
      imagePreview: tempCharacterImage || undefined,
      isLinked: false 
    };

    setCharacters([...characters, newCharacter]);
    resetForm();
  };

  const resetForm = () => {
    setTempCharacterDescriptionEn('');
    setTempCharacterDescriptionVn('');
    setTempCharacterImage(null);
    setTempRawCharacterText('');
    setTempCharacterName('');
    setIsAddingCharacter(false);
    setError(null);
  };

  const removeCharacter = (id: string) => {
    setCharacters(characters.filter(c => c.id !== id));
  };

  const toggleLinkCharacter = (id: string) => {
    setCharacters(characters.map(c => 
        c.id === id ? { ...c, isLinked: !c.isLinked } : c
    ));
  };

  const handleRefineCharacter = async (id: string) => {
    const char = characters.find(c => c.id === id);
    if (!char || !characterEditInstruction.trim()) return;

    setIsLoading(true);
    try {
        const { en, vn } = await refineCharacterDescriptionWithInstruction(char.description, characterEditInstruction);
        setCharacters(characters.map(c => c.id === id ? { ...c, description: en, descriptionVn: vn } : c));
        setEditingCharacterId(null);
        setCharacterEditInstruction('');
    } catch (e) {
        setError("Không thể chỉnh sửa nhân vật.");
    } finally {
         setIsLoading(false);
    }
  };

  const linkedCount = characters.filter(c => c.isLinked).length;

  return (
    <div className={`p-4 sm:p-6 rounded-2xl border shadow-lg transition-colors ${characters.length > 0 ? 'bg-amber-900/20 border-amber-700/50' : 'bg-slate-800/50 border-slate-700'}`}>
      
      {/* HEADER */}
      <div 
        className={`flex items-center justify-between ${isCollapsible ? 'cursor-pointer' : ''}`}
        onClick={() => isCollapsible && setIsMainExpanded(!isMainExpanded)}
      >
        <h2 className="text-lg sm:text-xl font-semibold flex items-center gap-2 text-white">
            <span className="bg-amber-600 p-1.5 rounded-lg"><Users size={18} /></span>
            {title}
        </h2>
        <div className="flex items-center gap-2">
            {characters.length > 0 && (
                <span className="text-xs font-medium bg-amber-950 text-amber-400 px-2 py-1 rounded-full border border-amber-800 flex items-center gap-1">
                    {characters.length} NV {linkedCount > 0 && <span className="text-green-400 border-l border-amber-800 pl-1 ml-1 flex items-center gap-0.5"><LinkIcon size={8}/>{linkedCount}</span>}
                </span>
            )}
            {isCollapsible && (
                <span className="text-slate-400">{isMainExpanded ? <ChevronUp size={20}/> : <ChevronDown size={20}/>}</span>
            )}
        </div>
      </div>

      {isMainExpanded && (
        <div className="mt-4 animate-fade-in">
             {/* LIST OF CHARACTERS */}
            <div className="space-y-4">
                {characters.map((char) => {
                    const isExpanded = expandedCharIds.has(char.id);
                    return (
                    <div key={char.id} className={`border rounded-xl p-3 relative overflow-hidden group transition-colors ${char.isLinked ? 'bg-green-900/10 border-green-600/50' : 'bg-slate-900/80 border-amber-800/50'}`}>
                        <div className="flex items-start gap-3">
                            {char.imagePreview ? (
                                <div className="relative shrink-0">
                                    <img src={char.imagePreview} alt={char.name} className="w-12 h-12 object-cover rounded-lg border border-amber-700/30" />
                                    <div className="absolute -bottom-1 -right-1 bg-green-500 rounded-full p-0.5 border border-slate-900" title="Có ảnh tham chiếu">
                                        <CheckSquare size={8} className="text-white" />
                                    </div>
                                </div>
                            ) : (
                                <div className="w-12 h-12 bg-amber-900/40 rounded-lg flex items-center justify-center text-amber-500 shrink-0">
                                    <User size={20} />
                                </div>
                            )}
                            
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between mb-1">
                                    <h3 className="text-amber-200 font-semibold text-sm truncate flex items-center gap-1">
                                        {char.name} <Lock size={10} className="text-amber-500/70" />
                                    </h3>
                                    {char.isLinked && <span className="text-[10px] font-bold bg-green-600 text-white px-1.5 rounded">LINKED</span>}
                                </div>
                                {/* DUAL LANGUAGE DISPLAY FOR LIST */}
                                <div className="grid grid-cols-1 gap-2">
                                    {/* English Box */}
                                    <div className="bg-slate-950/50 p-2 rounded border border-slate-800/50">
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="text-[10px] text-slate-500 uppercase font-bold">English</span>
                                            <button 
                                                onClick={(e) => {e.stopPropagation(); copyText(char.description, char.id, 'en')}} 
                                                className={`text-[10px] flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors ${copiedState?.id === char.id && copiedState.lang === 'en' ? 'bg-green-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                                            >
                                                {copiedState?.id === char.id && copiedState.lang === 'en' ? <Check size={10}/> : <Copy size={10}/>}
                                                Copy
                                            </button>
                                        </div>
                                        <p className={`text-xs text-slate-400 whitespace-pre-wrap ${isExpanded ? '' : 'line-clamp-3'}`}>{char.description}</p>
                                    </div>
                                    
                                    {/* Vietnamese Box */}
                                    <div className="bg-slate-950/50 p-2 rounded border border-slate-800/50">
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="text-[10px] text-slate-500 uppercase font-bold">Tiếng Việt</span>
                                            <button 
                                                onClick={(e) => {e.stopPropagation(); copyText(char.descriptionVn, char.id, 'vn')}} 
                                                className={`text-[10px] flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors ${copiedState?.id === char.id && copiedState.lang === 'vn' ? 'bg-green-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                                            >
                                                {copiedState?.id === char.id && copiedState.lang === 'vn' ? <Check size={10}/> : <Copy size={10}/>}
                                                Copy
                                            </button>
                                        </div>
                                        <p className={`text-xs text-slate-400 whitespace-pre-wrap ${isExpanded ? '' : 'line-clamp-3'}`}>{char.descriptionVn}</p>
                                    </div>
                                </div>
                                
                                {/* Expand/Collapse Toggle */}
                                <button 
                                    onClick={() => toggleExpandChar(char.id)}
                                    className="w-full flex items-center justify-center pt-1 text-slate-600 hover:text-amber-500 transition-colors mt-1"
                                    title={isExpanded ? "Thu gọn" : "Xem chi tiết"}
                                >
                                    {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                </button>
                            </div>
                        </div>

                        {/* Edit Mode for specific character */}
                        {editingCharacterId === char.id ? (
                            <div className="mt-3 animate-fade-in border-t border-slate-800 pt-2 relative">
                                {isLoading && <div className="absolute inset-0 bg-slate-900/80 z-10 flex items-center justify-center rounded"><LoadingSpinner text=""/></div>}
                                <input
                                    type="text"
                                    value={characterEditInstruction}
                                    onChange={(e) => setCharacterEditInstruction(e.target.value)}
                                    placeholder={`Sửa ${char.name}: "Tóc dài hơn", "Đổi áo đỏ"...`}
                                    className="w-full bg-slate-950 border border-amber-700/50 rounded-lg p-2 text-xs text-amber-100 mb-2"
                                    onKeyDown={(e) => e.key === 'Enter' && handleRefineCharacter(char.id)}
                                />
                                <div className="flex justify-end gap-2">
                                    <button onClick={() => setEditingCharacterId(null)} className="text-xs text-slate-400">Hủy</button>
                                    <button onClick={() => handleRefineCharacter(char.id)} className="text-xs bg-amber-700 text-white px-2 py-1 rounded">Lưu</button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center justify-between mt-2 border-t border-amber-900/30 pt-2">
                                {/* LINK TOGGLE BUTTON */}
                                <button 
                                    onClick={() => toggleLinkCharacter(char.id)}
                                    className={`text-xs flex items-center gap-1 px-2 py-1 rounded border transition-all ${
                                        char.isLinked 
                                        ? 'bg-green-600 border-green-500 text-white' 
                                        : 'bg-slate-800 border-slate-600 text-slate-400 hover:border-green-500 hover:text-green-400'
                                    }`}
                                >
                                    {char.isLinked ? <LinkIcon size={10} /> : <Unlink size={10} />}
                                    {char.isLinked ? 'Đã liên kết KB' : 'Liên kết Kịch Bản'}
                                </button>

                                <div className="flex gap-3">
                                    <button onClick={() => setEditingCharacterId(char.id)} className="text-xs text-amber-400 hover:text-amber-200 flex items-center gap-1"><Edit2 size={10}/> Sửa</button>
                                    <button onClick={() => removeCharacter(char.id)} className="text-xs text-slate-500 hover:text-red-400 flex items-center gap-1"><Trash2 size={10}/> Xóa</button>
                                </div>
                            </div>
                        )}
                    </div>
                )})}
            </div>

            {/* ADD NEW CHARACTER BUTTON */}
            {!isAddingCharacter ? (
                <button 
                    onClick={() => setIsAddingCharacter(true)}
                    className="mt-4 w-full py-2 border border-dashed border-slate-600 hover:border-amber-500 text-slate-400 hover:text-amber-400 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                    <Plus size={16} /> Thêm Nhân Vật Mới
                </button>
            ) : (
                /* NEW CHARACTER FORM */
                <div className="mt-4 bg-slate-900 p-4 rounded-xl border border-slate-700 animate-fade-in relative">
                    <button onClick={resetForm} className="absolute top-2 right-2 text-slate-500 hover:text-white"><X size={16}/></button>
                    <h3 className="text-sm font-medium text-white mb-3">Thêm nhân vật mới</h3>
                    
                    {error && <div className="bg-red-900/30 text-red-400 text-xs p-2 rounded mb-3 border border-red-800">{error}</div>}

                    {!tempCharacterDescriptionEn ? (
                        // Input Phase
                        <div className="space-y-3 relative">
                            {isLoading && (
                                <div className="absolute inset-0 bg-slate-900/90 z-10 flex items-center justify-center rounded-lg">
                                    <LoadingSpinner text="Đang phân tích..." />
                                </div>
                            )}
                            <div className="flex gap-2 bg-slate-800 p-1 rounded-lg inline-flex w-full sm:w-auto">
                                <button onClick={() => setCharacterInputMode('IMAGE')} className={`flex-1 sm:flex-none px-3 py-1 rounded text-xs font-medium transition-all ${characterInputMode === 'IMAGE' ? 'bg-slate-600 text-white' : 'text-slate-400'}`}>Ảnh</button>
                                <button onClick={() => setCharacterInputMode('TEXT')} className={`flex-1 sm:flex-none px-3 py-1 rounded text-xs font-medium transition-all ${characterInputMode === 'TEXT' ? 'bg-slate-600 text-white' : 'text-slate-400'}`}>Mô Tả</button>
                                <button onClick={() => setCharacterInputMode('PASTE')} className={`flex-1 sm:flex-none px-3 py-1 rounded text-xs font-medium transition-all flex items-center justify-center gap-1 ${characterInputMode === 'PASTE' ? 'bg-slate-600 text-white' : 'text-slate-400'}`}><ClipboardPaste size={12}/> NV có sẵn</button>
                            </div>

                            {characterInputMode === 'IMAGE' && (
                                <div onClick={() => charInputRef.current?.click()} className="w-full h-24 border-2 border-dashed border-slate-600 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:bg-slate-800 relative overflow-hidden">
                                    {tempCharacterImage ? (
                                        <img src={tempCharacterImage} className="w-full h-full object-cover opacity-50" alt="preview"/>
                                    ) : (
                                        <Upload className="text-slate-500 mb-1" size={20} />
                                    )}
                                    <span className="text-xs text-slate-400 absolute bottom-2">Tải ảnh lên để phân tích</span>
                                    <input type="file" ref={charInputRef} onChange={handleCharacterUpload} accept="image/*" className="hidden" />
                                </div>
                            )}

                            {characterInputMode === 'TEXT' && (
                                <div className="space-y-2">
                                    <textarea 
                                        value={tempRawCharacterText} 
                                        onChange={(e) => setTempRawCharacterText(e.target.value)}
                                        className="w-full bg-slate-800 border-none rounded-lg p-2 text-xs text-slate-200 h-20 focus:ring-1 focus:ring-amber-500" 
                                        placeholder="Mô tả: Tóc vàng, mắt xanh, mặc giáp sắt..."
                                    />
                                    <button onClick={handleCharacterTextAnalyze} disabled={!tempRawCharacterText.trim()} className="w-full bg-slate-700 hover:bg-slate-600 text-white text-xs py-2 rounded">Phân Tích & Tạo Prompt</button>
                                </div>
                            )}

                            {characterInputMode === 'PASTE' && (
                                <div className="space-y-2">
                                    <textarea 
                                        value={tempRawCharacterText} 
                                        onChange={(e) => setTempRawCharacterText(e.target.value)}
                                        className="w-full bg-slate-800 border-none rounded-lg p-2 text-xs text-slate-200 h-20 focus:ring-1 focus:ring-amber-500" 
                                        placeholder="Dán chi tiết tạo hình nhân vật vào đây..."
                                    />
                                    <button onClick={handlePasteDirectly} disabled={!tempRawCharacterText.trim()} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs py-2 rounded font-medium">Sử dụng ngay (Bỏ qua AI)</button>
                                </div>
                            )}
                        </div>
                    ) : (
                        // Review Phase
                        <div className="space-y-3">
                            <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                    <label className="text-[10px] text-slate-400 uppercase font-bold">English</label>
                                    <textarea 
                                        value={tempCharacterDescriptionEn}
                                        onChange={(e) => setTempCharacterDescriptionEn(e.target.value)}
                                        className="w-full bg-slate-800 p-2 rounded text-xs text-slate-300 italic h-32 overflow-y-auto border border-amber-900/30 resize-none focus:ring-1 focus:ring-amber-500"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] text-slate-400 uppercase font-bold">Tiếng Việt</label>
                                    <textarea 
                                        value={tempCharacterDescriptionVn}
                                        onChange={(e) => setTempCharacterDescriptionVn(e.target.value)}
                                        className="w-full bg-slate-800 p-2 rounded text-xs text-slate-300 italic h-32 overflow-y-auto border border-amber-900/30 resize-none focus:ring-1 focus:ring-amber-500"
                                    />
                                </div>
                            </div>
                            
                            <div className="space-y-2">
                                <label className="text-xs text-slate-400">Tên nhân vật (bắt buộc)</label>
                                <div className="flex items-center bg-slate-800 rounded-lg px-2">
                                    <Tag size={14} className="text-amber-500" />
                                    <input 
                                        type="text" 
                                        value={tempCharacterName}
                                        onChange={(e) => setTempCharacterName(e.target.value)}
                                        placeholder="VD: Người Nhện, Lan..."
                                        className="bg-transparent border-none text-white text-sm w-full focus:ring-0 py-2"
                                    />
                                </div>
                            </div>

                            <div className="flex gap-2 pt-2">
                                <button onClick={() => {setTempCharacterDescriptionEn(''); setTempCharacterDescriptionVn('');}} className="flex-1 bg-slate-700 hover:bg-slate-600 text-xs py-2 rounded text-white">Làm lại</button>
                                <button 
                                    onClick={saveCharacter} 
                                    disabled={!tempCharacterName.trim()}
                                    className="flex-1 bg-amber-600 hover:bg-amber-500 text-xs py-2 rounded text-white font-bold disabled:opacity-50"
                                >
                                    Lưu & Khóa
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
      )}
    </div>
  );
};
