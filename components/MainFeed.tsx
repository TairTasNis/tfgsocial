import React, { useEffect, useState, useRef, useCallback } from 'react';
import { User } from 'firebase/auth';
import { collection, query, orderBy, limit, getDocs, startAfter, QueryDocumentSnapshot, DocumentData } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { PostCard, PostData } from './PostCard';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2 } from 'lucide-react';

interface MainFeedProps {
  user: User;
  onPostClick: (post: PostData) => void;
  onUserClick: (userId: string) => void;
}

const POSTS_PER_PAGE = 4;

export const MainFeed: React.FC<MainFeedProps> = ({ user, onPostClick, onUserClick }) => {
  const [posts, setPosts] = useState<PostData[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(true);

  // Ref for the intersection observer target
  const observerTarget = useRef<HTMLDivElement>(null);

  const fetchPosts = useCallback(async (isInitial = false) => {
    try {
      const postsRef = collection(db, "posts");
      let q;

      if (isInitial) {
        q = query(postsRef, orderBy("createdAt", "desc"), limit(POSTS_PER_PAGE));
      } else {
        if (!lastVisible) return; // Should not happen if logic is correct
        q = query(postsRef, orderBy("createdAt", "desc"), startAfter(lastVisible), limit(POSTS_PER_PAGE));
      }

      const documentSnapshots = await getDocs(q);
      
      const newPosts = documentSnapshots.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as PostData[];

      // Check if we have more documents to load
      if (documentSnapshots.docs.length < POSTS_PER_PAGE) {
        setHasMore(false);
      } else {
        setHasMore(true);
      }

      // Store the last visible document for the next query cursor
      if (documentSnapshots.docs.length > 0) {
        setLastVisible(documentSnapshots.docs[documentSnapshots.docs.length - 1]);
      }

      if (isInitial) {
        setPosts(newPosts);
        setLoading(false);
      } else {
        setPosts(prev => [...prev, ...newPosts]);
        setLoadingMore(false);
      }
    } catch (error) {
      console.error("Error fetching posts:", error);
      setLoading(false);
      setLoadingMore(false);
    }
  }, [lastVisible]);

  // Initial load
  useEffect(() => {
    fetchPosts(true);
  }, []);

  // Intersection Observer for Infinite Scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasMore && !loading && !loadingMore) {
          setLoadingMore(true);
          fetchPosts(false);
        }
      },
      { threshold: 0.5 } // Trigger when 50% of the loader is visible
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => {
      if (observerTarget.current) {
        observer.unobserve(observerTarget.current);
      }
    };
  }, [fetchPosts, hasMore, loading, loadingMore]);

  return (
    <div className="space-y-6 pt-2">
      
      {/* Posts List */}
      <div className="space-y-3 pb-24">
        {loading ? (
           <div className="space-y-4">
               {[1, 2, 3].map(i => (
                   <div key={i} className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-gray-100 dark:border-slate-800 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)] animate-pulse">
                       {/* Header Skeleton */}
                       <div className="flex items-center gap-3 mb-4">
                           <div className="w-10 h-10 bg-slate-200 dark:bg-slate-800 rounded-full" />
                           <div className="space-y-2">
                               <div className="h-4 w-32 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                               <div className="h-3 w-20 bg-slate-100 dark:bg-slate-800 rounded-lg" />
                           </div>
                       </div>
                       
                       {/* Content Skeleton */}
                       <div className="space-y-3 mb-6">
                           <div className="h-4 w-full bg-slate-100 dark:bg-slate-800 rounded-lg" />
                           <div className="h-4 w-[90%] bg-slate-100 dark:bg-slate-800 rounded-lg" />
                           <div className="h-4 w-[60%] bg-slate-100 dark:bg-slate-800 rounded-lg" />
                       </div>
                   </div>
               ))}
           </div>
        ) : (
          <>
            <AnimatePresence initial={false}>
              {posts.map((post) => (
                <PostCard 
                  key={post.id} 
                  post={post} 
                  currentUser={user} 
                  onPostClick={onPostClick}
                  onUserClick={onUserClick}
                />
              ))}
            </AnimatePresence>
            
            {/* Observer Target / Loader */}
            <div ref={observerTarget} className="h-20 flex items-center justify-center w-full">
                {loadingMore && <Loader2 className="animate-spin text-slate-400" />}
                {!hasMore && posts.length > 0 && (
                    <span className="text-gray-400 dark:text-gray-600 text-sm">Вы посмотрели все записи</span>
                )}
            </div>
          </>
        )}

        {!loading && posts.length === 0 && (
            <div className="text-center py-20 text-gray-400">
                <p>Лента пока пуста. Будьте первым!</p>
            </div>
        )}
      </div>
    </div>
  );
};