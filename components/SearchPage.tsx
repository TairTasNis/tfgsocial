import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { PostCard, PostData } from './PostCard';
import { Search, Loader2, AlertCircle, FileSearch } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface SearchPageProps {
  currentUser: User;
  onPostClick: (post: PostData) => void;
  onUserClick: (userId: string) => void;
}

export const SearchPage: React.FC<SearchPageProps> = ({ currentUser, onPostClick, onUserClick }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<PostData[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    
    if (!searchTerm.trim()) return;

    setLoading(true);
    setHasSearched(true);
    setError('');
    setResults([]);

    try {
        // Optimization: Fetch latest 50 posts and filter client-side.
        // This avoids complex Firestore index requirements for text search and allows "contains" logic.
        const postsRef = collection(db, "posts");
        const q = query(postsRef, orderBy("createdAt", "desc"), limit(50));
        
        const snapshot = await getDocs(q);
        
        const term = searchTerm.toLowerCase();
        
        const filteredPosts = snapshot.docs
            .map(doc => ({ id: doc.id, ...doc.data() } as PostData))
            .filter(post => {
                const contentMatch = post.content?.toLowerCase().includes(term);
                const authorMatch = post.authorName?.toLowerCase().includes(term);
                return contentMatch || authorMatch;
            });

        setResults(filteredPosts);

    } catch (err: any) {
        console.error("Search error:", err);
        setError("Не удалось выполнить поиск. Проверьте соединение.");
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="pt-2 pb-24 space-y-4">
        {/* Search Bar */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm sticky top-0 z-30">
            <form onSubmit={handleSearch} className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-500" size={20} />
                <input 
                    type="text" 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Поиск постов и авторов..."
                    className="w-full bg-gray-100 dark:bg-slate-800 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-slate-400 pl-11 pr-4 py-3 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
                />
                {loading && (
                    <div className="absolute right-4 top-1/2 -translate-y-1/2">
                        <Loader2 className="animate-spin text-blue-500" size={18} />
                    </div>
                )}
            </form>
        </div>

        {/* Results Area */}
        <div className="space-y-4">
            {error && (
                <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-300 p-4 rounded-2xl flex items-center gap-3 border border-red-100 dark:border-red-900/30">
                    <AlertCircle size={20} />
                    <span className="text-sm font-medium">{error}</span>
                </div>
            )}

            {!loading && hasSearched && results.length === 0 && !error && (
                <div className="text-center py-10 opacity-60">
                    <FileSearch className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-slate-700" />
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">Ничего не найдено</h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Попробуйте изменить запрос</p>
                </div>
            )}

            {!hasSearched && (
                 <div className="text-center py-20 opacity-40">
                    <Search className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-slate-700" />
                    <p className="text-gray-500 dark:text-gray-400 font-medium">Введите текст для поиска</p>
                </div>
            )}

            <AnimatePresence mode="popLayout">
                {results.map(post => (
                    <PostCard 
                        key={post.id}
                        post={post}
                        currentUser={currentUser}
                        onPostClick={onPostClick}
                        onUserClick={onUserClick}
                    />
                ))}
            </AnimatePresence>
        </div>
    </div>
  );
};