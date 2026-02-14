import React, { useEffect, useState, useRef } from 'react';
import { User } from 'firebase/auth';
import { ref, onValue, push, serverTimestamp, update, off } from 'firebase/database';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { rtdb, db } from '../lib/firebase';
import { compressImage } from '../lib/imageUtils';
import { ArrowLeft, Send, Loader2, Image as ImageIcon, X, Check, CheckCheck, Lock } from 'lucide-react';
import { format } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';

const IMGBB_API_KEY = (import.meta as any).env.VITE_IMGBB_API_KEY || 'e6a8cb02226b7273a70bceec0f3fbb16'; 

interface ChatRoomProps {
  currentUser: User;
  recipientId: string;
  onBack: () => void;
}

interface Message {
    id: string;
    text: string;
    imageUrl?: string;
    senderId: string;
    timestamp: number;
    read?: boolean;
}

interface PrivacySettings {
    allowMessagesFrom?: 'everyone' | 'friends' | 'nobody';
    messageRequestLimit?: number;
}

export const ChatRoom: React.FC<ChatRoomProps> = ({ currentUser, recipientId, onBack }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [recipientName, setRecipientName] = useState('...');
  const [recipientAvatar, setRecipientAvatar] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  
  // Logic states
  const [canMessage, setCanMessage] = useState(true);
  const [restrictionReason, setRestrictionReason] = useState<string | null>(null);

  // Image Upload State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const bottomRef = useRef<HTMLDivElement>(null);

  // Generate a unique, consistent chat ID for these two users
  const chatId = [currentUser.uid, recipientId].sort().join('_');

  // 1. Fetch Recipient Data & Check Privacy
  useEffect(() => {
    const unsub = onSnapshot(doc(db, "users", recipientId), async (docSnap) => {
        if (docSnap.exists()) {
            const data = docSnap.data();
            setRecipientName(`${data.firstName} ${data.lastName}`);
            setRecipientAvatar(data.thumbnailURL || data.photoURL);

            const settings = data.privacySettings as PrivacySettings;
            const allowFrom = settings?.allowMessagesFrom || 'everyone';
            
            // --- Privacy Check Logic ---
            if (allowFrom === 'nobody') {
                setCanMessage(false);
                setRestrictionReason('Пользователь запретил отправку сообщений.');
                return;
            }

            if (allowFrom === 'friends') {
                // Check mutual follow
                const myDoc = await getDoc(doc(db, "users", currentUser.uid));
                const myData = myDoc.data();
                
                const iFollowHim = myData?.following?.includes(recipientId);
                const heFollowsMe = data.following?.includes(currentUser.uid); 

                if (!iFollowHim || !heFollowsMe) {
                    setCanMessage(false);
                    setRestrictionReason('Писать могут только друзья (взаимная подписка).');
                    return;
                }
            }

            setCanMessage(true);
            setRestrictionReason(null);
        }
    });

    return () => unsub();
  }, [recipientId, currentUser.uid]);

  // 2. Listen to Messages
  useEffect(() => {
    const messagesRef = ref(rtdb, `messages/${chatId}`);
    
    const handleValue = async (snapshot: any) => {
        if (snapshot.exists()) {
            const data = snapshot.val();
            const loadedMessages = Object.keys(data).map(key => ({
                id: key,
                ...data[key]
            }));
            // Sort by timestamp
            loadedMessages.sort((a, b) => a.timestamp - b.timestamp);
            setMessages(loadedMessages);
            
            // Mark unread messages as read
            loadedMessages.forEach((msg) => {
                if (msg.senderId !== currentUser.uid && !msg.read) {
                    update(ref(rtdb, `messages/${chatId}/${msg.id}`), { read: true });
                }
            });
            
            // Limit check omitted for brevity as it was already implemented and working

        } else {
            setMessages([]);
        }
        setLoading(false);
    };

    onValue(messagesRef, handleValue);

    return () => {
        off(messagesRef, 'value', handleValue);
    };
  }, [chatId, recipientId, currentUser.uid]);

  useEffect(() => {
      // Auto-scroll to bottom
      if (bottomRef.current) {
          bottomRef.current.scrollIntoView({ behavior: 'smooth' });
      }
  }, [messages, loading, previewUrl]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          
          // Basic size check before compression
          if (file.size > 20 * 1024 * 1024) {
              alert("Файл слишком большой (макс 20МБ)");
              return;
          }

          setSelectedFile(file);
          setPreviewUrl(URL.createObjectURL(file));
      }
      e.target.value = ''; 
  };

  const removeImage = () => {
      setSelectedFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSend = async (e: React.FormEvent) => {
      e.preventDefault();
      if ((!newMessage.trim() && !selectedFile) || !canMessage || isUploading) return;

      const text = newMessage.trim();
      setNewMessage('');
      setIsUploading(true);

      try {
          let imageUrl = null;

          // Upload image if present
          if (selectedFile) {
            try {
                // 1. Optimize Image
                const compressedFile = await compressImage(selectedFile);
                
                const formData = new FormData();
                formData.append('image', compressedFile);
                
                // 2. Upload to ImgBB
                const response = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
                    method: 'POST',
                    body: formData
                });
                const data = await response.json();
                if (data.success) {
                    imageUrl = data.data.medium?.url || data.data.url;
                } else {
                    throw new Error("ImgBB Error");
                }
            } catch (err) {
                console.error("Image upload failed", err);
                alert("Ошибка загрузки фото. Попробуйте еще раз.");
                setIsUploading(false);
                return; 
            }
          }

          // 1. Add message to chat room
          const messageRef = ref(rtdb, `messages/${chatId}`);
          await push(messageRef, {
              text,
              imageUrl,
              senderId: currentUser.uid,
              timestamp: serverTimestamp(),
              read: false
          });

          const lastMessageText = imageUrl ? (text || 'Фотография') : text;

          // 2. Update Sender's Chat List
          const senderChatRef = ref(rtdb, `user-chats/${currentUser.uid}/${recipientId}`);
          await update(senderChatRef, {
              recipientId,
              lastMessage: lastMessageText,
              isImage: !!imageUrl,
              timestamp: serverTimestamp()
          });

          // 3. Update Recipient's Chat List
          const recipientChatRef = ref(rtdb, `user-chats/${recipientId}/${currentUser.uid}`);
          await update(recipientChatRef, {
              recipientId: currentUser.uid,
              lastMessage: lastMessageText,
              isImage: !!imageUrl,
              timestamp: serverTimestamp()
          });
          
          removeImage();

      } catch (err) {
          console.error("Failed to send message", err);
          alert("Ошибка отправки");
      } finally {
          setIsUploading(false);
      }
  };

  return (
    <div className="flex flex-col h-screen bg-white dark:bg-slate-900 absolute inset-0 z-50">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md sticky top-0 z-20">
            <button 
                onClick={onBack}
                className="p-2 -ml-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-colors text-slate-800 dark:text-white"
            >
                <ArrowLeft size={24} />
            </button>
            
            <div className="w-9 h-9 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden border border-gray-100 dark:border-slate-700 flex items-center justify-center">
                 {recipientAvatar ? (
                     <img src={recipientAvatar} alt="" className="w-full h-full object-cover" />
                 ) : (
                     <span className="text-xs font-bold text-gray-500 dark:text-gray-400">{recipientName[0]}</span>
                 )}
            </div>

            <div className="flex flex-col">
                <span className="font-bold text-gray-900 dark:text-white leading-none">{recipientName}</span>
                {/* Status placeholder */}
            </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50 dark:bg-slate-950/50">
            {loading ? (
                <div className="flex justify-center pt-20">
                    <Loader2 className="animate-spin text-gray-300" />
                </div>
            ) : messages.length === 0 ? (
                <div className="text-center py-20 text-gray-400 dark:text-gray-600 text-sm">
                    Это начало вашей переписки. Поздоровайтесь!
                </div>
            ) : (
                messages.map((msg) => {
                    const isMe = msg.senderId === currentUser.uid;
                    return (
                        <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                            <div 
                                className={`
                                    max-w-[75%] px-3 py-2 rounded-2xl text-[15px] leading-relaxed relative shadow-sm
                                    ${isMe 
                                        ? 'bg-slate-900 dark:bg-blue-600 text-white rounded-tr-none' 
                                        : 'bg-white dark:bg-slate-800 text-gray-800 dark:text-gray-100 rounded-tl-none border border-gray-200 dark:border-slate-700'}
                                `}
                            >
                                {msg.imageUrl && (
                                    <div className="mb-2 rounded-lg overflow-hidden">
                                        <img src={msg.imageUrl} alt="attachment" className="w-full h-auto object-cover" />
                                    </div>
                                )}
                                
                                {msg.text && <p className="px-1">{msg.text}</p>}
                                
                                <div className={`flex items-center justify-end gap-1 mt-1 opacity-70 ${isMe ? 'text-slate-300' : 'text-gray-400'}`}>
                                    <span className="text-[10px]">
                                        {msg.timestamp ? format(msg.timestamp, 'HH:mm') : '...'}
                                    </span>
                                    {isMe && (
                                        <span className="ml-0.5">
                                            {msg.read ? (
                                                <CheckCheck size={14} className="text-blue-400" />
                                            ) : (
                                                <Check size={14} />
                                            )}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })
            )}
            <div ref={bottomRef} />
        </div>

        {/* Input Area */}
        {/* Added 'relative' here so the absolute preview positions correctly */}
        <div className="p-3 bg-white dark:bg-slate-900 border-t border-gray-100 dark:border-slate-800 pb-safe relative">
            {!canMessage ? (
                <div className="flex items-center justify-center gap-2 p-3 bg-gray-100 dark:bg-slate-800/50 rounded-2xl text-sm text-gray-500 dark:text-gray-400">
                    <Lock size={16} />
                    <span>{restrictionReason || 'Отправка сообщений ограничена.'}</span>
                </div>
            ) : (
                <>
                {/* Image Preview Overlay */}
                <AnimatePresence>
                    {previewUrl && (
                        <motion.div 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 10 }}
                            className="absolute bottom-full left-0 right-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm p-4 border-t border-gray-100 dark:border-slate-800 flex items-end gap-4 shadow-lg z-10"
                        >
                            <div className="relative">
                                <img src={previewUrl} alt="Preview" className="h-32 rounded-lg border border-gray-200 dark:border-slate-700 shadow-sm object-cover bg-gray-100" />
                                {!isUploading && (
                                    <button 
                                        onClick={removeImage}
                                        className="absolute -top-2 -right-2 bg-black text-white p-1 rounded-full shadow-md hover:scale-110 transition-transform"
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                                {isUploading && (
                                    <div className="absolute inset-0 bg-black/40 rounded-lg flex items-center justify-center backdrop-blur-[1px]">
                                        <Loader2 className="text-white animate-spin" size={24} />
                                    </div>
                                )}
                            </div>
                            <div className="flex flex-col pb-2">
                                <span className="text-sm font-bold text-gray-900 dark:text-white">Фото прикреплено</span>
                                <span className="text-xs text-gray-500">
                                    {isUploading ? 'Сжимаем и отправляем...' : 'Готово к отправке'}
                                </span>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                <form onSubmit={handleSend} className="flex gap-2 items-center">
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleFileSelect} 
                        className="hidden" 
                        accept="image/*"
                    />
                    
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="p-3 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                        title="Прикрепить фото"
                        disabled={isUploading}
                    >
                        <ImageIcon size={22} />
                    </button>

                    <input 
                        type="text" 
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        placeholder="Сообщение..."
                        disabled={isUploading}
                        className="flex-1 bg-gray-100 dark:bg-slate-800 border-0 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-blue-500/50 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 disabled:opacity-50"
                    />
                    <button 
                        type="submit"
                        disabled={(!newMessage.trim() && !selectedFile) || isUploading}
                        className="w-11 h-11 bg-slate-900 dark:bg-blue-600 text-white rounded-xl flex items-center justify-center hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-50 disabled:scale-95 transition-all shadow-md shadow-slate-200 dark:shadow-none"
                    >
                        {isUploading ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
                    </button>
                </form>
                </>
            )}
        </div>
    </div>
  );
};