import React, { useState, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, updateDoc, increment } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { PostCard, PostData } from './PostCard';
import { CommentItem, CommentData } from './CommentItem';
import { ArrowLeft, Send, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface PostDetailProps {
  post: PostData;
  currentUser: User;
  onBack: () => void;
  onUserClick: (userId: string) => void;
}

export const PostDetail: React.FC<PostDetailProps> = ({ post, currentUser, onBack, onUserClick }) => {
  const [commentTree, setCommentTree] = useState<CommentData[]>([]);
  const [totalComments, setTotalComments] = useState(0);
  const [loadingComments, setLoadingComments] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [isSending, setIsSending] = useState(false);
  
  // State for replying
  const [replyingTo, setReplyingTo] = useState<CommentData | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const commentsEndRef = useRef<HTMLDivElement>(null);

  // Fetch comments and build tree
  useEffect(() => {
    const q = query(
        collection(db, `posts/${post.id}/comments`), 
        orderBy('createdAt', 'asc') // Fetch by time to maintain order
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
        const allComments = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CommentData));
        setTotalComments(allComments.length);

        // Build Tree Structure
        const commentMap: { [key: string]: CommentData } = {};
        const roots: CommentData[] = [];

        // 1. Initialize map and arrays
        allComments.forEach(c => {
            commentMap[c.id] = { ...c, replies: [] };
        });

        // 2. Link children to parents
        allComments.forEach(c => {
            if (c.parentId && commentMap[c.parentId]) {
                commentMap[c.parentId].replies?.push(commentMap[c.id]);
            } else {
                roots.push(commentMap[c.id]);
            }
        });

        setCommentTree(roots);
        setLoadingComments(false);
    });
    return () => unsubscribe();
  }, [post.id]);

  // Scroll to bottom ONLY on initial load
  useEffect(() => {
    if (!loadingComments && commentsEndRef.current && totalComments === 0) {
        // Only auto scroll if empty or first load, logic can be adjusted based on preference
    }
  }, [loadingComments]);

  const handleSendComment = async (e: React.FormEvent) => {
      e.preventDefault();
      if(!commentText.trim()) return;
      
      setIsSending(true);
      try {
          await addDoc(collection(db, `posts/${post.id}/comments`), {
              text: commentText,
              authorId: currentUser.uid,
              authorName: currentUser.displayName || 'Пользователь',
              authorAvatar: currentUser.photoURL || null, // Save avatar
              createdAt: serverTimestamp(),
              likes: [],
              parentId: replyingTo ? replyingTo.id : null // Store relationship
          });

          // Update comment count on post
          const postRef = doc(db, "posts", post.id);
          await updateDoc(postRef, {
              commentsCount: increment(1)
          });

          setCommentText('');
          setReplyingTo(null); // Reset reply state
          
          // Smooth scroll to bottom if it's a root comment
          if (!replyingTo && commentsEndRef.current) {
            setTimeout(() => commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
          }

      } catch (error) {
          console.error("Error sending comment", error);
      } finally {
          setIsSending(false);
      }
  };

  const handleReplyClick = (comment: CommentData) => {
      setReplyingTo(comment);
      inputRef.current?.focus();
  };

  const cancelReply = () => {
      setReplyingTo(null);
  };

  const myAvatar = currentUser.photoURL;

  return (
    <div className="flex flex-col min-h-screen bg-white dark:bg-slate-900 relative">
      {/* Sticky Header */}
      <div className="sticky top-0 left-0 right-0 z-50 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-gray-100 dark:border-slate-800 px-4 h-14 flex items-center gap-3 shadow-sm">
        <button 
            onClick={onBack}
            className="p-2 -ml-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-colors text-slate-800 dark:text-white"
        >
            <ArrowLeft size={24} />
        </button>
        <div className="flex flex-col">
            <h2 className="text-base font-bold text-gray-900 dark:text-white leading-none">Публикация</h2>
            <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                {post.authorName}
            </span>
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 px-0 pt-2 pb-32">
          {/* Main Post Content */}
          <div className="mb-2">
            {/* Pass isFullView to remove border/shadow if desired, or keep generic card style */}
            <div className="px-0 sm:px-4">
                <PostCard 
                    post={post} 
                    currentUser={currentUser} 
                    isFullView={true} 
                    onUserClick={onUserClick}
                />
            </div>
          </div>

          {/* Comments Divider */}
          <div className="px-4 flex items-center gap-4 mb-6 mt-6">
              <h3 className="font-bold text-gray-900 dark:text-white">Комментарии</h3>
              <div className="h-px flex-1 bg-gray-200 dark:bg-slate-800"></div>
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-slate-800 px-2 py-0.5 rounded-lg">
                  {totalComments}
              </span>
          </div>

          {/* Comments List */}
          <div className="px-4 space-y-6">
              {loadingComments ? (
                  <div className="text-center py-10 text-gray-400">
                      <div className="animate-spin w-6 h-6 border-2 border-gray-300 border-t-blue-500 rounded-full mx-auto mb-2"></div>
                      Загрузка...
                  </div>
              ) : commentTree.length > 0 ? (
                  commentTree.map(comment => (
                      <CommentItem 
                        key={comment.id} 
                        comment={comment} 
                        postId={post.id}
                        currentUser={currentUser}
                        onReply={handleReplyClick}
                      />
                  ))
              ) : (
                  <div className="text-center py-10">
                      <p className="text-gray-400 text-sm">Здесь пока тихо. Будьте первым!</p>
                  </div>
              )}
              <div ref={commentsEndRef} />
          </div>
      </div>

      {/* Sticky Input Area */}
      <div className="fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-gray-100 dark:border-slate-800 z-40 pb-safe">
          {/* Reply Indicator */}
          <AnimatePresence>
            {replyingTo && (
                <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700 px-4 py-2 flex items-center justify-between"
                >
                    <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 overflow-hidden">
                        <span className="shrink-0 font-medium text-blue-600 dark:text-blue-400">Ответ для:</span>
                        <span className="font-semibold truncate">{replyingTo.authorName}</span>
                        <span className="text-gray-400 truncate text-xs">- {replyingTo.text.substring(0, 30)}...</span>
                    </div>
                    <button 
                        onClick={cancelReply}
                        className="p-1 hover:bg-gray-200 dark:hover:bg-slate-700 rounded-full transition-colors text-gray-500 dark:text-gray-400"
                    >
                        <X size={16} />
                    </button>
                </motion.div>
            )}
          </AnimatePresence>

          <div className="max-w-xl mx-auto p-3 sm:p-4 bg-white dark:bg-slate-900">
              <form onSubmit={handleSendComment} className="flex gap-2 items-center">
                  <div className="w-9 h-9 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center font-bold text-gray-500 dark:text-gray-400 text-xs shrink-0 overflow-hidden border border-gray-100 dark:border-slate-800">
                      {myAvatar ? (
                           <img src={myAvatar} alt="Me" className="w-full h-full object-cover" />
                      ) : (
                           currentUser.displayName?.[0] || 'U'
                      )}
                  </div>
                  <div className="flex-1 relative">
                    <input 
                        ref={inputRef}
                        type="text" 
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder={replyingTo ? `Ответ для ${replyingTo.authorName}...` : "Написать комментарий..."}
                        className="w-full bg-gray-100 dark:bg-slate-800 border-0 rounded-2xl pl-4 pr-10 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 focus:bg-white dark:focus:bg-slate-700 transition-all placeholder:text-gray-400 text-gray-900 dark:text-white"
                    />
                  </div>
                  <button 
                      type="submit"
                      disabled={!commentText.trim() || isSending}
                      className="bg-slate-900 dark:bg-blue-600 text-white w-11 h-11 rounded-xl disabled:opacity-50 disabled:scale-95 hover:bg-slate-800 dark:hover:bg-blue-700 active:scale-95 transition-all shadow-md shadow-slate-200 dark:shadow-none flex items-center justify-center shrink-0"
                  >
                      {isSending ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Send size={20} />}
                  </button>
              </form>
          </div>
      </div>
    </div>
  );
};