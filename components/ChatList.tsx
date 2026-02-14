import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { ref, onValue, off } from 'firebase/database';
import { doc, getDoc, collection, query, where, getDocs, limit } from 'firebase/firestore';
import { rtdb, db } from '../lib/firebase';
import { Loader2, MessageSquare, ChevronRight, Search, X, User as UserIcon, Camera } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

interface ChatListProps {
  currentUser: User;
  onSelectChat: (recipientId: string) => void;
}

interface ChatMetadata {
    recipientId: string;
    lastMessage: string;
    timestamp: number;
    recipientName?: string;
    recipientAvatar?: string;
    isImage?: boolean; // New flag to indicate if last msg was image
}

interface SearchResultUser {
    uid: string;
    firstName: string;
    lastName: string;
    username: string;
    photoURL?: string;
    thumbnailURL?: string;
}

export const ChatList: React.FC<ChatListProps> = ({ currentUser, onSelectChat }) => {
  const [chats, setChats] = useState<ChatMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Search State
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResultUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // 1. Fetch Existing Chats
  useEffect(() => {
    const userChatsRef = ref(rtdb, `user-chats/${currentUser.uid}`);

    const handleValue = async (snapshot: any) => {
        if (!snapshot.exists()) {
            setChats([]);
            setLoading(false);
            return;
        }

        const data = snapshot.val();
        const chatPromises = Object.keys(data).map(async (key) => {
            const chatInfo = data[key];
            const recipientId = chatInfo.recipientId || key;
            
            // Fetch recipient details from Firestore
            let recipientName = "Пользователь";
            let recipientAvatar = undefined;

            try {
                const userDoc = await getDoc(doc(db, "users", recipientId));
                if (userDoc.exists()) {
                    const userData = userDoc.data();
                    recipientName = `${userData.firstName} ${userData.lastName}`;
                    recipientAvatar = userData.thumbnailURL || userData.photoURL;
                }
            } catch (e) {
                console.error("Error fetching user details for chat list", e);
            }

            return {
                ...chatInfo,
                recipientId,
                recipientName,
                recipientAvatar,
            } as ChatMetadata;
        });

        const resolvedChats = await Promise.all(chatPromises);
        // Sort by newest
        resolvedChats.sort((a, b) => b.timestamp - a.timestamp);
        
        setChats(resolvedChats);
        setLoading(false);
    };

    onValue(userChatsRef, handleValue);

    return () => {
        off(userChatsRef, 'value', handleValue);
    };
  }, [currentUser.uid]);

  // 2. Search Logic
  const handleSearch = async (term: string) => {
      setSearchTerm(term);
      if (term.trim().length === 0) {
          setSearchResults([]);
          return;
      }

      setIsSearching(true);
      try {
          const usersRef = collection(db, "users");
          // Simple search by username (exact match or similar could be improved with dedicated search service)
          // Here we filter client side for better UX on small datasets, 
          // or we can implement 'startAt' logic if needed. 
          // For now, let's fetch a batch and filter.
          
          const q = query(usersRef, limit(20)); // Optimistic fetch
          const snapshot = await getDocs(q);
          
          const termLower = term.toLowerCase();
          const results = snapshot.docs
            .map(doc => doc.data() as SearchResultUser)
            .filter(u => 
                u.uid !== currentUser.uid && (
                    u.username.toLowerCase().includes(termLower) || 
                    u.firstName.toLowerCase().includes(termLower) || 
                    u.lastName.toLowerCase().includes(termLower)
                )
            );

          setSearchResults(results);
      } catch (e) {
          console.error("Search failed", e);
      } finally {
          setIsSearching(false);
      }
  };

  const clearSearch = () => {
      setSearchTerm('');
      setSearchResults([]);
  };

  if (loading) {
      return (
          <div className="flex justify-center pt-20">
              <Loader2 className="animate-spin text-blue-500" size={32} />
          </div>
      );
  }

  return (
    <div className="pt-2 pb-24 min-h-screen flex flex-col">
        {/* Search Bar */}
        <div className="px-4 mb-4">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input 
                    type="text" 
                    value={searchTerm}
                    onChange={(e) => handleSearch(e.target.value)}
                    placeholder="Найти собеседника..."
                    className="w-full bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-xl pl-10 pr-10 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-slate-700 text-gray-900 dark:text-white placeholder-gray-400"
                />
                {searchTerm && (
                    <button 
                        onClick={clearSearch}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                    >
                        <X size={16} />
                    </button>
                )}
            </div>
        </div>

        {/* Search Results Layer */}
        {searchTerm ? (
             <div className="px-4 space-y-2">
                 <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Результаты поиска</h3>
                 {isSearching ? (
                     <div className="flex justify-center py-4"><Loader2 className="animate-spin text-gray-300" /></div>
                 ) : searchResults.length > 0 ? (
                    searchResults.map(user => (
                        <div 
                            key={user.uid}
                            onClick={() => onSelectChat(user.uid)}
                            className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-gray-100 dark:border-slate-800 flex items-center gap-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors"
                        >
                            <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden shrink-0">
                                {user.thumbnailURL || user.photoURL ? (
                                    <img src={user.thumbnailURL || user.photoURL} alt="" className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-gray-500"><UserIcon size={18} /></div>
                                )}
                            </div>
                            <div>
                                <h4 className="font-bold text-gray-900 dark:text-white text-sm">{user.firstName} {user.lastName}</h4>
                                <p className="text-xs text-gray-500">@{user.username}</p>
                            </div>
                        </div>
                    ))
                 ) : (
                     <p className="text-center text-gray-400 text-sm py-4">Никого не найдено</p>
                 )}
             </div>
        ) : (
            /* Chat List */
            <div className="space-y-2 px-2 flex-1">
                {chats.length === 0 ? (
                     <div className="flex flex-col items-center justify-center pt-20 text-center px-6">
                        <div className="w-16 h-16 bg-blue-50 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4 text-blue-500 dark:text-blue-400">
                            <MessageSquare size={32} />
                        </div>
                        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Сообщений пока нет</h3>
                        <p className="text-gray-500 dark:text-gray-400 max-w-xs">
                            Воспользуйтесь поиском выше, чтобы найти друзей и начать общение.
                        </p>
                    </div>
                ) : (
                    chats.map((chat) => (
                        <motion.div
                            key={chat.recipientId}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            onClick={() => onSelectChat(chat.recipientId)}
                            className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm flex items-center gap-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors"
                        >
                            <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center overflow-hidden shrink-0 border border-gray-200 dark:border-slate-700">
                                {chat.recipientAvatar ? (
                                    <img src={chat.recipientAvatar} alt={chat.recipientName} className="w-full h-full object-cover" />
                                ) : (
                                    <span className="font-bold text-gray-500 dark:text-gray-400 text-lg">{chat.recipientName?.[0]}</span>
                                )}
                            </div>
                            
                            <div className="flex-1 min-w-0">
                                <div className="flex justify-between items-baseline mb-1">
                                    <h4 className="font-bold text-gray-900 dark:text-white truncate">{chat.recipientName}</h4>
                                    <span className="text-xs text-gray-400 dark:text-gray-500 whitespace-nowrap ml-2">
                                        {chat.timestamp ? format(chat.timestamp, 'HH:mm', { locale: ru }) : ''}
                                    </span>
                                </div>
                                <p className="text-sm text-gray-500 dark:text-gray-400 truncate flex items-center gap-1">
                                    {chat.isImage && <Camera size={14} />}
                                    {chat.isImage && !chat.lastMessage ? 'Фотография' : chat.lastMessage}
                                </p>
                            </div>
                            
                            <ChevronRight size={18} className="text-gray-300 dark:text-gray-600" />
                        </motion.div>
                    ))
                )}
            </div>
        )}
    </div>
  );
};