import React, { useState, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import { doc, deleteDoc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Heart, MessageCircle, Share2, Trash2, Check, X, Loader2, Maximize2, Download, Link as LinkIcon, MoreHorizontal, Repeat, ExternalLink, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';
import html2canvas from 'html2canvas';

export interface PostData {
  id: string;
  content: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  imageUrl?: string; 
  thumbnailUrl?: string; 
  createdAt: any;
  likes: string[];
  repostedBy?: string[]; 
  commentsCount: number;
}

interface PostCardProps {
  post: PostData;
  currentUser: User;
  onPostClick?: (post: PostData) => void;
  onUserClick?: (userId: string) => void;
  isFullView?: boolean;
}

export const PostCard: React.FC<PostCardProps> = ({ 
    post, 
    currentUser, 
    onPostClick,
    onUserClick,
    isFullView = false 
}) => {
  const [isLiked, setIsLiked] = useState(post.likes?.includes(currentUser.uid));
  const [isReposted, setIsReposted] = useState(post.repostedBy?.includes(currentUser.uid) || false);
  const [repostsCount, setRepostsCount] = useState(post.repostedBy?.length || 0);
  
  // States
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showFullImage, setShowFullImage] = useState(false);
  
  // Link Warning State
  const [pendingLink, setPendingLink] = useState<string | null>(null);

  // Share Menu States
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  
  const postRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsLiked(post.likes?.includes(currentUser.uid));
    setIsReposted(post.repostedBy?.includes(currentUser.uid) || false);
    setRepostsCount(post.repostedBy?.length || 0);
  }, [post.likes, post.repostedBy, currentUser.uid]);

  useEffect(() => {
    if (showShareMenu) {
        const handleClickOutside = () => setShowShareMenu(false);
        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [showShareMenu]);

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation(); 
    setIsLiked(!isLiked);
    
    const postRef = doc(db, "posts", post.id);
    try {
      if (isLiked) {
        await updateDoc(postRef, { likes: arrayRemove(currentUser.uid) });
      } else {
        await updateDoc(postRef, { likes: arrayUnion(currentUser.uid) });
      }
    } catch (error) {
      console.error("Error updating like", error);
      setIsLiked(isLiked); 
    }
  };

  const handleRepost = async (e: React.MouseEvent) => {
      e.stopPropagation();
      const newStatus = !isReposted;
      setIsReposted(newStatus);
      setRepostsCount(prev => newStatus ? prev + 1 : prev - 1);

      const postRef = doc(db, "posts", post.id);
      try {
          if (newStatus) {
              await updateDoc(postRef, { repostedBy: arrayUnion(currentUser.uid) });
          } else {
              await updateDoc(postRef, { repostedBy: arrayRemove(currentUser.uid) });
          }
      } catch (error) {
          console.error("Error updating repost", error);
          setIsReposted(!newStatus);
          setRepostsCount(prev => !newStatus ? prev + 1 : prev - 1);
      }
  };

  const initiateDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowDeleteConfirm(true);
  };

  const cancelDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowDeleteConfirm(false);
  };

  const confirmDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDeleting(true);
    
    try {
      await deleteDoc(doc(db, "posts", post.id));
    } catch (error: any) {
      console.error("Error deleting post:", error);
      alert(`Не удалось удалить пост: ${error.message}`);
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const toggleShareMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowShareMenu(!showShareMenu);
  };

  const handleCopyLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(`${window.location.origin}/post/${post.id}`);
    alert("Ссылка скопирована!");
    setShowShareMenu(false);
  };

  const handleDownloadPng = async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!postRef.current) return;
      
      setIsGeneratingImage(true);

      try {
          const canvas = await html2canvas(postRef.current, {
              useCORS: true, 
              scale: 2, 
              backgroundColor: null, // Let styles handle bg
              ignoreElements: (element) => {
                  return element.classList.contains('no-export');
              }
          });

          const image = canvas.toDataURL("image/png");
          const link = document.createElement("a");
          link.href = image;
          link.download = `post-${post.id}.png`;
          link.click();
      } catch (error) {
          console.error("Failed to generate image", error);
          alert("Не удалось сохранить изображение");
      } finally {
          setIsGeneratingImage(false);
          setShowShareMenu(false);
      }
  };

  const handleImageClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      setShowFullImage(true);
  };

  const handleAuthorClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (onUserClick) {
          onUserClick(post.authorId);
      }
  };

  // --- Link Handling Logic ---

  const processContent = (html: string) => {
      // 1. Basic Sanitize
      let processed = html
        .replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gm, "")
        .replace(/<iframe\b[^>]*>([\s\S]*?)<\/iframe>/gm, "")
        .replace(/on\w+="[^"]*"/g, "");

      // 2. Auto-linkify plain text URLs
      const urlRegex = /(?<!href="|src="|">)(\b(https?:\/\/[^\s<]+|www\.[^\s<]+)\b)/g;
      
      processed = processed.replace(urlRegex, (match) => {
          let url = match;
          if (url.startsWith('www.')) url = 'http://' + url;
          return `<a href="${url}" target="_blank" class="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">${match}</a>`;
      });

      // 3. Ensure all <a> tags have the right classes and attributes
      processed = processed.replace(/<a\b/g, '<a target="_blank" rel="noopener noreferrer" class="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"');

      return processed;
  };

  const handleContentClick = (e: React.MouseEvent) => {
      const target = e.target as HTMLElement;
      // Check if clicked element is a link or inside a link
      const linkElement = target.tagName === 'A' ? target : target.closest('a');
      
      if (linkElement) {
          e.preventDefault();
          e.stopPropagation(); // Stop post expansion
          const url = (linkElement as HTMLAnchorElement).getAttribute('href');
          if (url) {
              setPendingLink(url);
          }
      }
  };

  const confirmNavigation = () => {
      if (pendingLink) {
          window.open(pendingLink, '_blank', 'noopener,noreferrer');
          setPendingLink(null);
      }
  };

  const isOwner = currentUser.uid === post.authorId;
  const date = post.createdAt?.toDate ? post.createdAt.toDate() : new Date();

  const displayAvatar = isOwner ? currentUser.photoURL : post.authorAvatar;
  const displayImage = post.thumbnailUrl || post.imageUrl;

  return (
    <>
        <motion.div
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            onClick={() => !isFullView && onPostClick && onPostClick(post)}
            className={`bg-white dark:bg-slate-900 rounded-3xl shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)] dark:shadow-none border border-gray-100 dark:border-slate-800 overflow-visible transition-all ${!isFullView ? 'cursor-pointer hover:shadow-md hover:border-gray-200 dark:hover:border-slate-700' : ''}`}
        >
        <div ref={postRef} className={`bg-white dark:bg-slate-900 rounded-3xl ${isFullView ? 'p-6' : 'p-4'}`}>
            {/* Header */}
            <div className="flex justify-between items-start mb-3">
            <div 
                className="flex items-center gap-3 group cursor-pointer"
                onClick={handleAuthorClick}
            >
                <div className={`bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center font-bold overflow-hidden border border-gray-100 dark:border-slate-700 transition-all group-hover:scale-105 group-hover:shadow-md ${isFullView ? 'w-12 h-12 text-lg' : 'w-9 h-9 text-sm'}`}>
                {displayAvatar ? (
                    <img src={displayAvatar} alt={post.authorName} className="w-full h-full object-cover" />
                ) : (
                    <span className="text-gray-500 dark:text-gray-400">{post.authorName?.[0] || 'U'}</span>
                )}
                </div>
                <div>
                <h3 className={`font-semibold text-gray-900 dark:text-white leading-tight group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors ${isFullView ? 'text-lg' : 'text-base'}`}>{post.authorName}</h3>
                <p className="text-xs text-gray-400 dark:text-gray-500 font-medium">
                    {formatDistanceToNow(date, { addSuffix: true, locale: ru })}
                </p>
                </div>
            </div>
            
            {/* Owner Actions */}
            {isOwner && (
                <div className="flex items-center gap-1 z-10 no-export">
                {showDeleteConfirm ? (
                    <>
                    <button 
                        type="button"
                        onClick={confirmDelete}
                        disabled={isDeleting}
                        className="p-1.5 text-white bg-red-500 hover:bg-red-600 rounded-full transition-all shadow-md"
                    >
                        {isDeleting ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                    </button>
                    <button 
                        type="button"
                        onClick={cancelDelete}
                        disabled={isDeleting}
                        className="p-1.5 text-gray-500 bg-gray-100 dark:bg-slate-800 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-700 rounded-full transition-all"
                    >
                        <X size={14} />
                    </button>
                    </>
                ) : (
                    <button 
                        type="button"
                        onClick={initiateDelete}
                        className="p-2 text-gray-300 dark:text-slate-600 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full transition-all"
                    >
                    <Trash2 size={16} />
                    </button>
                )}
                </div>
            )}
            </div>

            {/* Content Text (Rich Text + Auto Links) */}
            <div className="mb-3" onClick={handleContentClick}>
                {post.content && (
                    <div 
                        className={`text-gray-800 dark:text-slate-200 leading-relaxed break-words pb-1 prose prose-sm max-w-none dark:prose-invert ${!isFullView ? 'line-clamp-6 text-[15px]' : 'text-base'}`}
                        dangerouslySetInnerHTML={{ __html: processContent(post.content) }}
                    />
                )}
                {!isFullView && post.content.length > 300 && (
                    <span className="text-sm text-blue-500 dark:text-blue-400 font-medium mt-1 inline-block no-export">Читать полностью</span>
                )}
            </div>

            {/* Content Image */}
            {displayImage && (
                <div 
                    className="mb-4 rounded-2xl overflow-hidden border border-gray-100 dark:border-slate-800 cursor-zoom-in relative group bg-gray-50 dark:bg-slate-950"
                    onClick={handleImageClick}
                >
                    <img 
                        src={displayImage} 
                        alt="Post attachment" 
                        className="w-full h-auto max-h-[500px] object-cover"
                        loading="lazy"
                        crossOrigin="anonymous" 
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100 no-export">
                        <Maximize2 className="text-white drop-shadow-md" />
                    </div>
                </div>
            )}

            {/* Footer Actions */}
            <div className="flex items-center gap-6 pt-2 border-t border-gray-50 dark:border-slate-800 no-export relative">
                <button 
                    onClick={handleLike}
                    className={`flex items-center gap-2 text-sm font-medium transition-colors ${isLiked ? 'text-red-500' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                >
                    <Heart size={isFullView ? 22 : 18} className={isLiked ? 'fill-current' : ''} />
                    <span>{post.likes?.length || 0}</span>
                </button>

                <div className="flex items-center gap-2 text-sm font-medium text-gray-500 dark:text-gray-400">
                    <MessageCircle size={isFullView ? 22 : 18} />
                    <span>{post.commentsCount || 0}</span>
                </div>

                <button 
                    onClick={handleRepost}
                    className={`flex items-center gap-2 text-sm font-medium transition-colors ${isReposted ? 'text-yellow-500' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                >
                    <Repeat size={isFullView ? 22 : 18} strokeWidth={isReposted ? 2.5 : 2} />
                    <span>{repostsCount > 0 ? repostsCount : ''}</span>
                </button>

                <div className="ml-auto relative">
                    <button 
                        onClick={toggleShareMenu}
                        className="flex items-center gap-2 text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
                    >
                        {isGeneratingImage ? <Loader2 size={isFullView ? 22 : 18} className="animate-spin" /> : <Share2 size={isFullView ? 22 : 18} />}
                    </button>
                    
                    <AnimatePresence>
                        {showShareMenu && (
                            <motion.div 
                                initial={{ opacity: 0, scale: 0.9, y: 10 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.9, y: 10 }}
                                className="absolute bottom-full right-0 mb-2 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-gray-100 dark:border-slate-700 z-50 overflow-hidden"
                            >
                                <div className="p-1">
                                    <button 
                                        onClick={handleCopyLink}
                                        className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors text-left"
                                    >
                                        <LinkIcon size={16} />
                                        Копировать ссылку
                                    </button>
                                    <button 
                                        onClick={handleDownloadPng}
                                        disabled={isGeneratingImage}
                                        className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors text-left"
                                    >
                                        <Download size={16} />
                                        Сохранить как PNG
                                    </button>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
        </motion.div>

        {/* Lightbox Modal */}
        <AnimatePresence>
            {showFullImage && (post.imageUrl || post.thumbnailUrl) && (
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={(e) => {
                        e.stopPropagation();
                        setShowFullImage(false);
                    }}
                    className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4 backdrop-blur-md cursor-zoom-out"
                >
                    <motion.div 
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.9, opacity: 0 }}
                        className="relative max-w-full max-h-full"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button 
                            onClick={() => setShowFullImage(false)}
                            className="absolute -top-12 right-0 p-2 text-white/70 hover:text-white transition-colors"
                        >
                            <X size={24} />
                        </button>
                        <img 
                            src={post.imageUrl || post.thumbnailUrl} 
                            alt="Full size" 
                            className="max-w-full max-h-[90vh] rounded-lg shadow-2xl object-contain"
                        />
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>

        {/* EXTERNAL LINK WARNING MODAL */}
        <AnimatePresence>
            {pendingLink && (
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setPendingLink(null)}
                >
                    <motion.div 
                        initial={{ scale: 0.9, opacity: 0, y: 20 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.9, opacity: 0, y: 20 }}
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 dark:border-slate-800"
                    >
                        <div className="flex flex-col items-center text-center">
                            <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/30 rounded-full flex items-center justify-center mb-4 text-orange-500">
                                <AlertTriangle size={24} />
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Переход по ссылке</h3>
                            <p className="text-gray-500 dark:text-gray-400 text-sm mb-4 leading-relaxed">
                                Вы переходите на сторонний сайт. Мы не несем ответственности за его содержимое.
                            </p>
                            <div className="w-full bg-gray-50 dark:bg-slate-950 p-3 rounded-lg mb-6 border border-gray-200 dark:border-slate-800">
                                <p className="text-xs text-gray-400 font-mono break-all line-clamp-2">
                                    {pendingLink}
                                </p>
                            </div>
                            
                            <div className="flex gap-3 w-full">
                                <button 
                                    onClick={() => setPendingLink(null)}
                                    className="flex-1 py-2.5 bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 font-semibold rounded-xl hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors"
                                >
                                    Отмена
                                </button>
                                <button 
                                    onClick={confirmNavigation}
                                    className="flex-1 py-2.5 bg-slate-900 dark:bg-blue-600 text-white font-semibold rounded-xl hover:bg-slate-800 dark:hover:bg-blue-700 shadow-md shadow-slate-200 dark:shadow-none transition-colors flex items-center justify-center gap-2"
                                >
                                    <span>Перейти</span>
                                    <ExternalLink size={14} />
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    </>
  );
};