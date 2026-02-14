import React, { useState, useRef, useEffect } from 'react';
import { User } from 'firebase/auth';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { compressImage } from '../lib/imageUtils';
import { Image as ImageIcon, X, Loader2, Bold, Italic, Underline, Link as LinkIcon, Type } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// Use Environment Variable
const IMGBB_API_KEY = (import.meta as any).env.VITE_IMGBB_API_KEY || 'e6a8cb02226b7273a70bceec0f3fbb16'; 

interface CreatePostProps {
  user: User;
  onSuccess?: () => void; 
  onCancel?: () => void;
}

export const CreatePost: React.FC<CreatePostProps> = ({ user, onSuccess, onCancel }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasContent, setHasContent] = useState(false);
  
  // Formatting State
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false
  });
  
  // Image State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  // Focus on mount
  useEffect(() => {
      if (editorRef.current) {
          editorRef.current.focus();
      }
  }, []);

  const checkFormats = () => {
      setActiveFormats({
          bold: document.queryCommandState('bold'),
          italic: document.queryCommandState('italic'),
          underline: document.queryCommandState('underline'),
      });
  };

  const handleInput = () => {
      if (editorRef.current) {
          const text = editorRef.current.innerText.trim();
          setHasContent(text.length > 0 || !!selectedFile);
          checkFormats();
      }
  };

  const handleKeyUpMouseUp = () => {
      checkFormats();
  };

  // --- Formatting Logic ---
  
  const execCommand = (command: string, value: string | undefined = undefined) => {
    document.execCommand(command, false, value);
    if (editorRef.current) editorRef.current.focus();
    checkFormats();
  };

  const handleLink = () => {
    const url = prompt("Введите ссылку (URL):", "https://");
    if (!url) return;

    if (editorRef.current) editorRef.current.focus();
    
    // Try to apply to selection first
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) {
        document.execCommand('createLink', false, url);
    } else {
        // Just insert full HTML anchor at cursor
        const text = prompt("Текст ссылки (оставьте пустым чтобы использовать URL):", "");
        const linkText = text || url;
        const linkHtml = `<a href="${url}" target="_blank" rel="noopener noreferrer">${linkText}</a>&nbsp;`;
        document.execCommand('insertHTML', false, linkHtml);
    }
    checkFormats();
  };

  // --- Image Logic ---
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          if (file.size > 20 * 1024 * 1024) {
              alert("Файл слишком большой (макс 20МБ)");
              return;
          }
          setSelectedFile(file);
          setPreviewUrl(URL.createObjectURL(file));
          setHasContent(true);
      }
  };

  const removeImage = () => {
      setSelectedFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      
      if (editorRef.current) {
          setHasContent(editorRef.current.innerText.trim().length > 0);
      } else {
          setHasContent(false);
      }
  };

  // --- Submit Logic ---
  const handleSubmit = async () => {
    if (!editorRef.current) return;
    const contentHtml = editorRef.current.innerHTML;
    const contentText = editorRef.current.innerText.trim();

    if (!contentText && !selectedFile && !contentHtml.includes('<img')) return;

    setIsSubmitting(true);
    try {
      let imageUrl = null;
      let thumbnailUrl = null;

      // 1. Upload Image to ImgBB if selected
      if (selectedFile) {
          // COMPRESSION STEP
          const compressedFile = await compressImage(selectedFile);

          const formData = new FormData();
          formData.append('image', compressedFile);

          const response = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
              method: 'POST',
              body: formData
          });

          const data = await response.json();
          if (data.success) {
              imageUrl = data.data.url;
              // Use medium or thumb as compressed version
              thumbnailUrl = data.data.medium?.url || data.data.thumb?.url || data.data.url; 
          } else {
              throw new Error("Ошибка загрузки изображения");
          }
      }

      // 2. Save Post to Firestore
      await addDoc(collection(db, "posts"), {
        content: contentHtml, // Saving HTML now
        authorId: user.uid,
        authorName: user.displayName || "Аноним",
        authorAvatar: user.photoURL || null,
        imageUrl: imageUrl, 
        thumbnailUrl: thumbnailUrl, 
        createdAt: serverTimestamp(),
        likes: [],
        commentsCount: 0
      });

      // Reset
      if (editorRef.current) editorRef.current.innerHTML = '';
      removeImage();
      
      if (onSuccess) {
          onSuccess();
      }

    } catch (error) {
      console.error("Error adding post: ", error);
      alert("Не удалось опубликовать пост");
    } finally {
      setIsSubmitting(false);
    }
  };

  const avatarUrl = user.photoURL;
  
  return (
    <div className="flex flex-col h-full bg-white relative">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-white z-10">
          <button 
            onClick={onCancel}
            className="text-gray-900 font-medium text-base p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors"
          >
              Отмена
          </button>
          
          <span className="font-bold text-gray-900 text-lg">Новый пост</span>

          <button 
            onClick={handleSubmit}
            disabled={!hasContent || isSubmitting}
            className={`
                px-4 py-1.5 rounded-full font-semibold text-sm transition-all
                ${!hasContent || isSubmitting 
                    ? 'bg-slate-100 text-slate-400' 
                    : 'bg-slate-900 text-white hover:bg-slate-800 shadow-md shadow-slate-200'}
            `}
          >
              {isSubmitting ? <Loader2 size={16} className="animate-spin mx-2" /> : 'Опубликовать'}
          </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col">
        <div className="flex gap-3 h-full">
             <div className="w-10 h-10 bg-slate-100 rounded-full shrink-0 flex items-center justify-center font-bold text-gray-500 overflow-hidden">
                {avatarUrl ? (
                    <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                    user.displayName?.[0] || 'U'
                )}
            </div>
            
            <div className="flex-1 relative h-full flex flex-col">
                {/* Editable Area */}
                <div 
                    ref={editorRef}
                    contentEditable
                    onInput={handleInput}
                    onKeyUp={handleKeyUpMouseUp}
                    onMouseUp={handleKeyUpMouseUp}
                    className="w-full h-full text-xl text-gray-900 focus:outline-none empty:before:content-['Что_у_вас_нового?'] empty:before:text-gray-400 empty:before:pointer-events-none"
                    style={{ minHeight: '150px' }}
                />
            </div>
        </div>
      </div>

      {/* Attachments & Toolbar Area */}
      <div className="border-t border-gray-100 bg-white pb-safe">
         
         {/* Compact Image Preview */}
         <AnimatePresence>
            {previewUrl && (
                <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="px-4 pt-3 overflow-hidden"
                >
                    <div className="relative inline-block group">
                        <img 
                            src={previewUrl} 
                            alt="Preview" 
                            className="h-24 w-auto rounded-xl object-cover border border-gray-100 shadow-sm"
                        />
                        <button
                            onClick={removeImage}
                            className="absolute -top-2 -right-2 p-1 bg-black text-white rounded-full shadow-md hover:scale-110 transition-transform"
                        >
                            <X size={12} />
                        </button>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>

        {/* Toolbar */}
        <div className="px-2 py-2 flex items-center justify-between overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1 bg-gray-50 rounded-xl p-1">
                <button 
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => execCommand('bold')} 
                    className={`p-2.5 rounded-lg transition-all ${activeFormats.bold ? 'bg-slate-200 text-slate-900 shadow-inner' : 'text-gray-600 hover:bg-white hover:text-black hover:shadow-sm'}`}
                    title="Жирный"
                >
                    <Bold size={20} />
                </button>
                <button 
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => execCommand('italic')} 
                    className={`p-2.5 rounded-lg transition-all ${activeFormats.italic ? 'bg-slate-200 text-slate-900 shadow-inner' : 'text-gray-600 hover:bg-white hover:text-black hover:shadow-sm'}`}
                    title="Курсив"
                >
                    <Italic size={20} />
                </button>
                <button 
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => execCommand('underline')} 
                    className={`p-2.5 rounded-lg transition-all ${activeFormats.underline ? 'bg-slate-200 text-slate-900 shadow-inner' : 'text-gray-600 hover:bg-white hover:text-black hover:shadow-sm'}`}
                    title="Подчеркнутый"
                >
                    <Underline size={20} />
                </button>
                 <div className="w-px h-6 bg-gray-300 mx-1"></div>
                <button 
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleLink} 
                    className="p-2.5 text-gray-600 hover:bg-white hover:text-black hover:shadow-sm rounded-lg transition-all"
                    title="Ссылка"
                >
                    <LinkIcon size={20} />
                </button>
            </div>

            <div className="pl-4">
                <input 
                    type="file" 
                    ref={fileInputRef}
                    onChange={handleFileSelect}
                    accept="image/*"
                    className="hidden"
                />
                <button 
                    onClick={() => fileInputRef.current?.click()}
                    className={`p-2.5 rounded-xl transition-colors ${selectedFile ? 'text-blue-600 bg-blue-50' : 'text-gray-500 hover:bg-gray-100'}`}
                >
                    <ImageIcon size={24} />
                </button>
            </div>
        </div>
      </div>
    </div>
  );
};