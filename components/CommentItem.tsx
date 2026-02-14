import React, { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Heart, Reply, Trash2, Loader2, Check, X } from 'lucide-react';
import { doc, updateDoc, deleteDoc, arrayUnion, arrayRemove, increment } from 'firebase/firestore';
import { db } from '../lib/firebase';

export interface CommentData {
  id: string;
  text: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string; // New field
  createdAt: any;
  likes?: string[];
  parentId?: string | null;
  replies?: CommentData[];
}

interface CommentItemProps {
  comment: CommentData;
  postId: string;
  currentUser: User;
  onReply: (comment: CommentData) => void;
  depth?: number;
}

export const CommentItem: React.FC<CommentItemProps> = ({ 
    comment, 
    postId, 
    currentUser, 
    onReply,
    depth = 0
}) => {
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  
  // Delete State
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    setIsLiked(comment.likes?.includes(currentUser.uid) || false);
    setLikeCount(comment.likes?.length || 0);
  }, [comment.likes, currentUser.uid]);

  const handleLike = async () => {
    const newIsLiked = !isLiked;
    setIsLiked(newIsLiked);
    setLikeCount(prev => newIsLiked ? prev + 1 : prev - 1);

    const commentRef = doc(db, `posts/${postId}/comments`, comment.id);
    try {
      if (newIsLiked) {
        await updateDoc(commentRef, { likes: arrayUnion(currentUser.uid) });
      } else {
        await updateDoc(commentRef, { likes: arrayRemove(currentUser.uid) });
      }
    } catch (error) {
      console.error("Error updating comment like", error);
      setIsLiked(!newIsLiked);
      setLikeCount(prev => !newIsLiked ? prev + 1 : prev - 1);
    }
  };

  const confirmDelete = async () => {
      setIsDeleting(true);
      try {
          await deleteDoc(doc(db, `posts/${postId}/comments`, comment.id));
          const postRef = doc(db, "posts", postId);
          await updateDoc(postRef, {
              commentsCount: increment(-1)
          });
          
      } catch (error) {
          console.error("Error deleting comment:", error);
          alert("Не удалось удалить комментарий");
          setIsDeleting(false);
          setShowDeleteConfirm(false);
      }
  };

  const date = comment.createdAt?.toDate ? comment.createdAt.toDate() : new Date();
  const isOwner = currentUser.uid === comment.authorId;
  const isNestedVisual = depth > 0;

  // Determine avatar: Live if me, stored if others
  const displayAvatar = isOwner ? currentUser.photoURL : comment.authorAvatar;

  return (
    <div className={`flex flex-col ${isNestedVisual ? 'mt-3' : ''}`}>
        <div className="flex gap-3 relative">
            {/* Avatar */}
            <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-xs font-bold text-gray-500 shrink-0 z-10 overflow-hidden border border-gray-100">
                {displayAvatar ? (
                    <img src={displayAvatar} alt={comment.authorName} className="w-full h-full object-cover" />
                ) : (
                    comment.authorName?.[0] || 'U'
                )}
            </div>

            {/* Content Bubble */}
            <div className="flex-1 min-w-0">
                <div className="bg-gray-50 p-3 rounded-2xl rounded-tl-none border border-gray-100 group relative">
                    <div className="flex justify-between items-baseline mb-1">
                        <span className="font-semibold text-sm text-gray-900 truncate pr-2">{comment.authorName}</span>
                        <span className="text-[10px] text-gray-400 whitespace-nowrap">
                            {formatDistanceToNow(date, { addSuffix: true, locale: ru })}
                        </span>
                    </div>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed break-words">{comment.text}</p>
                    
                    {/* Delete Button */}
                    {isOwner && (
                        <div className={`absolute top-2 right-2 flex items-center gap-1 ${showDeleteConfirm ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} transition-opacity`}>
                            {showDeleteConfirm ? (
                                <>
                                    <button 
                                        onClick={confirmDelete}
                                        disabled={isDeleting}
                                        className="p-1 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
                                    >
                                        {isDeleting ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                                    </button>
                                    <button 
                                        onClick={() => setShowDeleteConfirm(false)}
                                        className="p-1 bg-gray-200 text-gray-500 rounded-full hover:bg-gray-300 transition-colors"
                                    >
                                        <X size={12} />
                                    </button>
                                </>
                            ) : (
                                <button 
                                    onClick={() => setShowDeleteConfirm(true)}
                                    className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-all"
                                    title="Удалить"
                                >
                                    <Trash2 size={14} />
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* Actions Bar */}
                <div className="flex items-center gap-4 mt-1 ml-1">
                    <button 
                        onClick={handleLike}
                        className={`flex items-center gap-1.5 text-xs font-medium transition-colors ${isLiked ? 'text-red-500' : 'text-gray-400 hover:text-gray-600'}`}
                    >
                        <Heart size={12} className={isLiked ? 'fill-current' : ''} />
                        <span>{likeCount > 0 ? likeCount : 'Нравится'}</span>
                    </button>
                    <button 
                        onClick={() => onReply(comment)}
                        className="flex items-center gap-1.5 text-xs font-medium text-gray-400 hover:text-gray-600 transition-colors"
                    >
                        <Reply size={12} />
                        <span>Ответить</span>
                    </button>
                </div>
            </div>
        </div>

        {/* Recursive Replies */}
        {comment.replies && comment.replies.length > 0 && (
            <div className="pl-4 sm:pl-8 relative">
                <div className="absolute left-[15px] sm:left-[31px] top-0 bottom-4 w-px bg-gray-200 rounded-b-full"></div>
                
                {comment.replies.map(reply => (
                    <div key={reply.id} className="relative">
                         <div className="absolute -left-[17px] sm:-left-[33px] top-[18px] w-4 h-4 border-l border-b border-gray-200 rounded-bl-xl"></div>
                         
                         <CommentItem 
                            comment={reply} 
                            postId={postId} 
                            currentUser={currentUser} 
                            onReply={onReply}
                            depth={depth + 1}
                        />
                    </div>
                ))}
            </div>
        )}
    </div>
  );
};