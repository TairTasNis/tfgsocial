import React, { useEffect, useState, useRef, useCallback } from 'react';
import { User, updateProfile } from 'firebase/auth';
import { collection, query, where, onSnapshot, doc, updateDoc, arrayUnion, arrayRemove, orderBy, limit, startAfter, getDocs, QueryDocumentSnapshot, DocumentData, getCountFromServer } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { compressImage } from '../lib/imageUtils';
import { PostCard, PostData } from './PostCard';
import { User as UserIcon, Calendar, MapPin, Edit3, Save, X, Loader2, Camera, Maximize2, Repeat, UserPlus, UserCheck, AlertCircle, MessageCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

const IMGBB_API_KEY = (import.meta as any).env.VITE_IMGBB_API_KEY || 'e6a8cb02226b7273a70bceec0f3fbb16'; 
const POSTS_PER_PAGE = 5;

interface UserProfileProps {
  currentUser: User; // The logged-in user
  targetUserId: string; // The user whose profile we are viewing
  onPostClick?: (post: PostData) => void;
  onChatStart?: (targetUserId: string) => void;
}

interface UserProfileData {
  username: string;
  firstName: string;
  lastName: string;
  bio?: string;
  location?: string;
  createdAt: string;
  photoURL?: string; 
  thumbnailURL?: string;
  followers?: string[];
  following?: string[];
}

type Tab = 'posts' | 'reposts';

export const UserProfile: React.FC<UserProfileProps> = ({ currentUser, targetUserId, onPostClick, onChatStart }) => {
  const isOwnProfile = currentUser.uid === targetUserId;

  // Pagination State
  const [posts, setPosts] = useState<PostData[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('posts');
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const observerTarget = useRef<HTMLDivElement>(null);
  
  // Stats State
  const [totalPostCount, setTotalPostCount] = useState(0);

  // Error State
  const [error, setError] = useState<string | null>(null);
  
  // Profile Data State
  const [profileData, setProfileData] = useState<UserProfileData | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isFollowLoading, setIsFollowLoading] = useState(false);

  // Edit Mode State
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    bio: '',
    location: ''
  });
  const [isSaving, setIsSaving] = useState(false);

  // Avatar Upload State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [showFullAvatar, setShowFullAvatar] = useState(false);

  // 1. Fetch Profile Data (Realtime)
  useEffect(() => {
    const fetchProfile = async () => {
      setLoadingProfile(true);
      const unsub = onSnapshot(doc(db, "users", targetUserId), (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data() as UserProfileData;
          setProfileData(data);
          
          const followers = data.followers || [];
          setIsFollowing(followers.includes(currentUser.uid));

          if (isOwnProfile) {
            setEditForm({
              bio: data.bio || '',
              location: data.location || ''
            });
          }
        }
        setLoadingProfile(false);
      });
      return () => unsub();
    };

    fetchProfile();
  }, [targetUserId, currentUser.uid, isOwnProfile]);

  // 1.1 Fetch Total Post Count
  useEffect(() => {
    const fetchCount = async () => {
        try {
            const coll = collection(db, "posts");
            const q = query(coll, where("authorId", "==", targetUserId));
            const snapshot = await getCountFromServer(q);
            setTotalPostCount(snapshot.data().count);
        } catch (err) {
            console.error("Error fetching post count:", err);
        }
    };
    fetchCount();
  }, [targetUserId]);

  // 2. Fetch Posts Logic (Paginated)
  const fetchPosts = useCallback(async (isInitial = false) => {
    try {
        if (isInitial) {
            setError(null);
        }

        const postsRef = collection(db, "posts");
        let q;

        // Base constraints based on tab
        const baseConstraints = activeTab === 'posts' 
            ? where("authorId", "==", targetUserId)
            : where("repostedBy", "array-contains", targetUserId);

        if (isInitial) {
            q = query(
                postsRef, 
                baseConstraints,
                orderBy("createdAt", "desc"), 
                limit(POSTS_PER_PAGE)
            );
        } else {
            if (!lastVisible) return;
            q = query(
                postsRef, 
                baseConstraints,
                orderBy("createdAt", "desc"), 
                startAfter(lastVisible), 
                limit(POSTS_PER_PAGE)
            );
        }

        const documentSnapshots = await getDocs(q);
        
        const newPosts = documentSnapshots.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        })) as PostData[];

        if (documentSnapshots.docs.length < POSTS_PER_PAGE) {
            setHasMore(false);
        } else {
            setHasMore(true);
        }

        if (documentSnapshots.docs.length > 0) {
            setLastVisible(documentSnapshots.docs[documentSnapshots.docs.length - 1]);
        }

        if (isInitial) {
            setPosts(newPosts);
            setLoadingPosts(false);
        } else {
            setPosts(prev => [...prev, ...newPosts]);
            setLoadingMore(false);
        }

    } catch (error: any) {
        console.error("Error fetching user posts:", error);
        
        if (error.code === 'failed-precondition') {
            setError("Требуется создание индекса в Firestore. Ссылки для создания находятся в консоли браузера.");
        } else {
            setError("Не удалось загрузить публикации.");
        }
        
        setLoadingPosts(false);
        setLoadingMore(false);
    }
  }, [targetUserId, activeTab, lastVisible]);

  // Reset and fetch when Tab or User changes
  useEffect(() => {
    setPosts([]);
    setLastVisible(null);
    setHasMore(true);
    setLoadingPosts(true);
    setError(null);
    
    // Slight delay to ensure state is reset before fetch
    const timeout = setTimeout(() => {
        fetchPosts(true);
    }, 50);

    return () => clearTimeout(timeout);
  }, [targetUserId, activeTab]);

  // Intersection Observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasMore && !loadingPosts && !loadingMore && !error) {
          setLoadingMore(true);
          fetchPosts(false);
        }
      },
      { threshold: 0.1 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => {
      if (observerTarget.current) {
        observer.unobserve(observerTarget.current);
      }
    };
  }, [fetchPosts, hasMore, loadingPosts, loadingMore, error]);


  // --- Follow Logic ---
  const handleFollowToggle = async () => {
    if (isOwnProfile) return;
    setIsFollowLoading(true);

    const targetUserRef = doc(db, "users", targetUserId);
    const currentUserRef = doc(db, "users", currentUser.uid);

    try {
        if (isFollowing) {
            await updateDoc(targetUserRef, { followers: arrayRemove(currentUser.uid) });
            await updateDoc(currentUserRef, { following: arrayRemove(targetUserId) });
            setIsFollowing(false);
        } else {
            await updateDoc(targetUserRef, { followers: arrayUnion(currentUser.uid) });
            await updateDoc(currentUserRef, { following: arrayUnion(targetUserId) });
            setIsFollowing(true);
        }
    } catch (error) {
        console.error("Error toggling follow:", error);
        alert("Ошибка при обновлении подписки");
    } finally {
        setIsFollowLoading(false);
    }
  };


  const handleSaveProfile = async () => {
    setIsSaving(true);
    try {
      const userRef = doc(db, "users", currentUser.uid);
      await updateDoc(userRef, {
        bio: editForm.bio,
        location: editForm.location
      });
      
      setIsEditing(false);
    } catch (error) {
      console.error("Error updating profile:", error);
      alert("Не удалось сохранить изменения");
    } finally {
      setIsSaving(false);
    }
  };

  const cancelEdit = () => {
    setIsEditing(false);
    if (profileData) {
      setEditForm({
        bio: profileData.bio || '',
        location: profileData.location || ''
      });
    }
  };

  const handleStartChat = () => {
      if (onChatStart) {
          onChatStart(targetUserId);
      }
  };

  // --- AVATAR UPLOAD LOGIC ---
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isOwnProfile) return;
    if (!e.target.files || !e.target.files[0]) return;
    
    const file = e.target.files[0];
    if (file.size > 20 * 1024 * 1024) { 
        alert("Файл слишком большой. Максимум 20МБ.");
        return;
    }

    setIsUploading(true);

    try {
        // COMPRESS AVATAR
        const compressedFile = await compressImage(file, 500, 0.8);

        const formData = new FormData();
        formData.append('image', compressedFile);
        
        const response = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (data.success) {
            const fullUrl = data.data.url;
            const thumbUrl = data.data.thumb?.url || data.data.medium?.url || fullUrl; 

            const userRef = doc(db, "users", currentUser.uid);
            await updateDoc(userRef, {
                photoURL: fullUrl,
                thumbnailURL: thumbUrl
            });

            await updateProfile(currentUser, {
                photoURL: thumbUrl
            });
        } else {
            throw new Error(data.error?.message || "Ошибка загрузки изображения");
        }

    } catch (error: any) {
        console.error("Upload error:", error);
        alert(`Не удалось загрузить фото: ${error.message}`);
    } finally {
        setIsUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const getFormattedDate = (dateString?: string) => {
    if (!dateString) return 'Недавно';
    try {
      return format(new Date(dateString), 'd MMMM yyyy', { locale: ru });
    } catch (e) {
      return 'Недавно';
    }
  };

  const avatarUrl = profileData?.thumbnailURL || profileData?.photoURL;
  const displayName = profileData ? `${profileData.firstName} ${profileData.lastName}` : 'Загрузка...';

  if (loadingProfile && !profileData) {
    return (
        <div className="flex justify-center items-center py-20">
             <Loader2 className="animate-spin text-blue-500" size={32} />
        </div>
    );
  }

  return (
    <div className="space-y-6">
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileSelect} 
        className="hidden" 
        accept="image/*"
      />

      {/* Profile Header Card */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white dark:bg-slate-900 rounded-[2rem] shadow-sm border border-gray-100 dark:border-slate-800 overflow-hidden relative"
      >
        <div className="h-32 bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950 relative">
            <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
        </div>

        <div className="px-6 pb-6 relative">
            <div className="relative -mt-12 mb-4 flex justify-between items-end">
                {/* Avatar Area */}
                <div className="relative group">
                    <div 
                        onClick={() => setShowFullAvatar(true)}
                        className="w-24 h-24 rounded-2xl bg-white dark:bg-slate-800 p-1 shadow-lg cursor-pointer overflow-hidden relative"
                    >
                        {avatarUrl ? (
                            <img 
                                src={avatarUrl} 
                                alt={displayName} 
                                className="w-full h-full object-cover rounded-xl"
                            />
                        ) : (
                            <div className="w-full h-full bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-slate-700 dark:to-slate-600 rounded-xl flex items-center justify-center text-3xl font-bold text-indigo-600 dark:text-indigo-200">
                                {displayName[0] || <UserIcon size={32} />}
                            </div>
                        )}
                         <div className="absolute inset-1 rounded-xl bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Maximize2 className="text-white drop-shadow-md" size={20} />
                         </div>
                    </div>

                    {isOwnProfile && (
                        <button 
                            onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
                            disabled={isUploading}
                            className="absolute -bottom-2 -right-2 p-2 bg-slate-900 dark:bg-blue-600 text-white rounded-xl shadow-md hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors z-10 border-2 border-white dark:border-slate-800"
                            title="Загрузить фото"
                        >
                            {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                        </button>
                    )}
                </div>
                
                {/* Action Buttons */}
                {isOwnProfile ? (
                    !isEditing ? (
                        <button 
                            onClick={() => setIsEditing(true)}
                            className="mb-2 px-4 py-2 bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-800 dark:text-gray-200 rounded-xl text-sm font-semibold transition-colors flex items-center gap-2"
                        >
                            <Edit3 size={16} />
                            <span>Ред. профиль</span>
                        </button>
                    ) : (
                        <div className="flex gap-2 mb-2">
                            <button 
                                onClick={cancelEdit}
                                disabled={isSaving}
                                className="px-4 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-semibold transition-colors flex items-center gap-2"
                            >
                                <X size={16} />
                            </button>
                            <button 
                                onClick={handleSaveProfile}
                                disabled={isSaving}
                                className="px-4 py-2 bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-colors flex items-center gap-2"
                            >
                                {isSaving ? <Loader2 size={16} className="animate-spin"/> : <Save size={16} />}
                                <span>Сохранить</span>
                            </button>
                        </div>
                    )
                ) : (
                    <div className="flex gap-2 mb-2">
                         <button 
                            onClick={handleStartChat}
                            className="px-3 py-2 bg-gray-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors shadow-sm"
                            title="Написать сообщение"
                        >
                            <MessageCircle size={20} />
                        </button>
                        <button 
                            onClick={handleFollowToggle}
                            disabled={isFollowLoading}
                            className={`px-6 py-2 rounded-xl text-sm font-semibold transition-all shadow-sm flex items-center gap-2
                                ${isFollowing 
                                    ? 'bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 text-gray-700 dark:text-gray-300 hover:bg-red-50 hover:text-red-600 dark:hover:text-red-400 dark:hover:border-red-900/50 hover:border-red-200' 
                                    : 'bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-700 hover:shadow-md'}`}
                        >
                            {isFollowLoading ? (
                                <Loader2 size={16} className="animate-spin" />
                            ) : isFollowing ? (
                                <>
                                    <UserCheck size={16} />
                                    <span>Подписки</span>
                                </>
                            ) : (
                                <>
                                    <UserPlus size={16} />
                                    <span>Подписаться</span>
                                </>
                            )}
                        </button>
                    </div>
                )}
            </div>

            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white leading-tight">
                    {displayName}
                </h1>
                <p className="text-gray-500 dark:text-gray-400 font-medium text-base">
                    {profileData?.username ? `@${profileData.username}` : '...'}
                </p>
            </div>

            <div className="space-y-4 mb-6">
                <AnimatePresence mode="wait">
                  {isEditing ? (
                    <motion.div 
                      key="editing"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="space-y-4"
                    >
                      <div>
                        <label className="block text-xs font-bold text-gray-400 dark:text-gray-500 uppercase mb-1">О себе</label>
                        <textarea
                          value={editForm.bio}
                          onChange={(e) => setEditForm({...editForm, bio: e.target.value})}
                          placeholder="Расскажите о себе..."
                          className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-200 dark:focus:ring-slate-600 resize-none h-24 text-gray-900 dark:text-white"
                        />
                      </div>
                      <div>
                         <label className="block text-xs font-bold text-gray-400 dark:text-gray-500 uppercase mb-1">Город / Локация</label>
                         <div className="relative">
                            <MapPin size={16} className="absolute left-3 top-3 text-gray-400" />
                            <input 
                              type="text"
                              value={editForm.location}
                              onChange={(e) => setEditForm({...editForm, location: e.target.value})}
                              placeholder="Например: Москва"
                              className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-200 dark:focus:ring-slate-600 text-gray-900 dark:text-white"
                            />
                         </div>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="viewing"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    >
                      {profileData?.bio ? (
                        <p className="text-gray-700 dark:text-gray-300 leading-relaxed mb-4 whitespace-pre-wrap">
                            {profileData.bio}
                        </p>
                      ) : (
                        <p className="text-gray-400 dark:text-gray-600 italic mb-4 text-sm">
                            Описание профиля не заполнено.
                        </p>
                      )}

                      <div className="flex flex-wrap gap-4 text-sm text-gray-500 dark:text-gray-400">
                          {profileData?.location && (
                             <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                                <MapPin size={15} className="text-red-500 dark:text-red-400" />
                                <span>{profileData.location}</span>
                             </div>
                          )}
                          <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                              <Calendar size={15} className="text-blue-500 dark:text-blue-400" />
                              <span>В tfgsocial с {getFormattedDate(profileData?.createdAt)}</span>
                          </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
            </div>

            <div className="flex items-center justify-between border-t border-gray-100 dark:border-slate-800 pt-6">
                <div className="text-center sm:text-left">
                    <span className="block text-xl font-bold text-gray-900 dark:text-white">{profileData?.followers?.length || 0}</span>
                    <span className="text-sm text-gray-500 dark:text-gray-400 font-medium">Подписчиков</span>
                </div>
                <div className="text-center sm:text-left">
                    <span className="block text-xl font-bold text-gray-900 dark:text-white">{profileData?.following?.length || 0}</span>
                    <span className="text-sm text-gray-500 dark:text-gray-400 font-medium">Подписок</span>
                </div>
                 <div className="text-center sm:text-left">
                    <span className="block text-xl font-bold text-gray-900 dark:text-white">{totalPostCount}</span>
                    <span className="text-sm text-gray-500 dark:text-gray-400 font-medium">Постов</span>
                </div>
            </div>
        </div>
      </motion.div>

      {/* User Posts Section */}
      <div className="space-y-4 pb-10">
        <div className="flex items-center gap-4 px-2 border-b border-gray-100 dark:border-slate-800 pb-2">
            <button
                onClick={() => setActiveTab('posts')}
                className={`text-sm font-bold pb-2 transition-colors relative ${activeTab === 'posts' ? 'text-gray-900 dark:text-white' : 'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'}`}
            >
                Публикации
                {activeTab === 'posts' && <motion.div layoutId="tab" className="absolute bottom-[-9px] left-0 right-0 h-0.5 bg-slate-900 dark:bg-white rounded-full" />}
            </button>
            <button
                onClick={() => setActiveTab('reposts')}
                className={`text-sm font-bold pb-2 transition-colors relative ${activeTab === 'reposts' ? 'text-gray-900 dark:text-white' : 'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'}`}
            >
                Репосты
                {activeTab === 'reposts' && <motion.div layoutId="tab" className="absolute bottom-[-9px] left-0 right-0 h-0.5 bg-slate-900 dark:bg-white rounded-full" />}
            </button>
        </div>

        {loadingPosts ? (
           <div className="text-center py-10">
               <div className="animate-spin w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full mx-auto mb-3"></div>
               <p className="text-gray-400 text-sm">Загрузка...</p>
           </div>
        ) : error ? (
            <div className="bg-red-50 dark:bg-red-900/20 rounded-2xl p-6 text-center border border-red-100 dark:border-red-900/30">
                <div className="w-12 h-12 bg-red-100 dark:bg-red-900/50 rounded-full flex items-center justify-center mx-auto mb-3 text-red-500">
                    <AlertCircle size={24} />
                </div>
                <h3 className="text-red-900 dark:text-red-300 font-medium mb-1">Ошибка загрузки</h3>
                <p className="text-red-600 dark:text-red-400 text-sm mb-4">
                    {error}
                </p>
                {error.includes('индекс') && (
                     <p className="text-xs text-red-400 dark:text-red-500">
                         Проверьте консоль браузера (F12) и перейдите по ссылкам для настройки базы данных.
                     </p>
                )}
            </div>
        ) : posts.length > 0 ? (
            <>
                <div className="space-y-3">
                    {posts.map((post) => (
                        <PostCard 
                            key={post.id} 
                            post={post} 
                            currentUser={currentUser} 
                            onPostClick={onPostClick}
                        />
                    ))}
                </div>
                {/* Loader for infinite scroll */}
                <div ref={observerTarget} className="h-10 flex items-center justify-center w-full mt-4">
                    {loadingMore && <Loader2 className="animate-spin text-slate-400" />}
                    {!hasMore && (
                         <span className="text-gray-300 dark:text-gray-600 text-xs">Больше ничего нет</span>
                    )}
                </div>
            </>
        ) : (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-10 text-center border border-gray-100 dark:border-slate-800 border-dashed">
                <div className="w-16 h-16 bg-gray-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-gray-300 dark:text-slate-600">
                    {activeTab === 'posts' ? <Edit3 size={24} /> : <Repeat size={24} />}
                </div>
                <h3 className="text-gray-900 dark:text-white font-medium mb-1">
                    {activeTab === 'posts' ? 'Нет публикаций' : 'Нет репостов'}
                </h3>
                <p className="text-gray-500 dark:text-gray-400 text-sm">
                    {activeTab === 'posts' 
                        ? 'У этого пользователя пока нет постов.' 
                        : 'Этот пользователь еще ничего не репостнул.'}
                </p>
            </div>
        )}
      </div>

      {/* Full Screen Avatar Modal */}
      <AnimatePresence>
        {showFullAvatar && (
            <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowFullAvatar(false)}
                className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4 backdrop-blur-sm cursor-zoom-out"
            >
                <motion.div 
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.9, opacity: 0 }}
                    className="relative max-w-full max-h-full"
                    onClick={(e) => e.stopPropagation()}
                >
                    <button 
                        onClick={() => setShowFullAvatar(false)}
                        className="absolute -top-12 right-0 p-2 text-white/70 hover:text-white transition-colors"
                    >
                        <X size={24} />
                    </button>
                    <img 
                        src={avatarUrl} 
                        alt="Full Avatar" 
                        className="max-w-full max-h-[85vh] rounded-lg shadow-2xl object-contain"
                    />
                </motion.div>
            </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};