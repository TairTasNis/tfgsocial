import React, { useState, useEffect } from 'react';
import { AuthLayout } from './components/AuthLayout';
import { LoginForm } from './components/LoginForm';
import { RegisterForm } from './components/RegisterForm';
import { MainFeed } from './components/MainFeed';
import { UserProfile } from './components/UserProfile';
import { PostDetail } from './components/PostDetail';
import { Header } from './components/Header';
import { CreatePost } from './components/CreatePost'; 
import { BottomNav } from './components/BottomNav'; 
import { SearchPage } from './components/SearchPage';
import { ChatList } from './components/ChatList';
import { ChatRoom } from './components/ChatRoom';
import { AnimatePresence, motion } from 'framer-motion';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './lib/firebase';
import { Loader2 } from 'lucide-react';
import { PostData } from './components/PostCard';

type AuthView = 'login' | 'register';
type AppView = 'feed' | 'profile' | 'create' | 'search' | 'messages';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authView, setAuthView] = useState<AuthView>('login');
  const [appView, setAppView] = useState<AppView>('feed');
  const [selectedPost, setSelectedPost] = useState<PostData | null>(null);
  
  // Theme State
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // State to track which profile we are viewing.
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [previousView, setPreviousView] = useState<AppView>('feed');

  // Chat State
  const [activeChatRecipientId, setActiveChatRecipientId] = useState<string | null>(null);

  // Auth & Theme Initialization
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });

    // Check Local Storage for theme, default to Light
    const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
    if (savedTheme === 'dark') {
        setTheme('dark');
        document.documentElement.classList.add('dark');
    } else {
        setTheme('light');
        document.documentElement.classList.remove('dark');
    }

    return () => unsubscribe();
  }, []);

  const toggleTheme = () => {
      const newTheme = theme === 'light' ? 'dark' : 'light';
      setTheme(newTheme);
      localStorage.setItem('theme', newTheme);
      
      if (newTheme === 'dark') {
          document.documentElement.classList.add('dark');
      } else {
          document.documentElement.classList.remove('dark');
      }
  };

  const toggleAuthView = () => {
    setAuthView((prev) => (prev === 'login' ? 'register' : 'login'));
  };

  const handleNavigate = (view: AppView) => {
    if (view === 'create') {
        setPreviousView(appView === 'create' ? 'feed' : appView);
    }
    if (view === 'profile') {
        setViewingProfileId(null);
    }
    if (view !== 'messages') {
        setActiveChatRecipientId(null);
    }
    setAppView(view);
    setSelectedPost(null); 
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUserClick = (userId: string) => {
      setViewingProfileId(userId);
      setAppView('profile');
      setSelectedPost(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePostClick = (post: PostData) => {
    setSelectedPost(post);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackFromPost = () => {
    setSelectedPost(null);
  };

  const handleCreateSuccess = () => {
      setAppView('feed'); 
  };

  const handleCreateCancel = () => {
      setAppView(previousView);
  };

  const handleChatStart = (targetUserId: string) => {
      setActiveChatRecipientId(targetUserId);
      setAppView('messages');
      window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChatSelect = (recipientId: string) => {
      setActiveChatRecipientId(recipientId);
  };

  const handleBackFromChat = () => {
      setActiveChatRecipientId(null);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#FDFDFD] dark:bg-slate-950">
        <Loader2 className="animate-spin text-slate-400" size={32} />
      </div>
    );
  }

  // Если пользователь вошел в систему
  if (user) {
    const isFullScreen = appView === 'create' || !!selectedPost || !!activeChatRecipientId;

    return (
      <div className="min-h-screen w-full bg-[#F3F4F6] dark:bg-slate-950 text-slate-800 dark:text-slate-100 pb-0 transition-colors duration-200">
        
        {!isFullScreen && (
            <Header 
                user={user} 
                onNavigate={(view) => handleNavigate(view as AppView)} 
                currentView={appView} 
                theme={theme}
                toggleTheme={toggleTheme}
            />
        )}
        
        {/* Full Screen Chat Room Overlay */}
        <AnimatePresence>
            {appView === 'messages' && activeChatRecipientId && (
                <motion.div
                    key="chat-room"
                    initial={{ x: '100%' }}
                    animate={{ x: 0 }}
                    exit={{ x: '100%' }}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    className="fixed inset-0 z-[60]"
                >
                    <ChatRoom 
                        currentUser={user}
                        recipientId={activeChatRecipientId}
                        onBack={handleBackFromChat}
                    />
                </motion.div>
            )}
        </AnimatePresence>
        
        <main className={`max-w-xl mx-auto ${isFullScreen ? 'p-0 min-h-screen bg-white dark:bg-slate-900' : 'px-4 pt-4 pb-24 min-h-screen'}`}>
           <AnimatePresence mode="wait">
             {selectedPost ? (
                <motion.div
                  key="post-detail"
                  initial={{ opacity: 0, x: '100%' }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: '100%' }}
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  className="min-h-screen bg-white dark:bg-slate-900"
                >
                  <PostDetail 
                    post={selectedPost} 
                    currentUser={user} 
                    onBack={handleBackFromPost}
                    onUserClick={handleUserClick}
                  />
                </motion.div>
             ) : appView === 'create' ? (
                <motion.div
                    key="create"
                    initial={{ opacity: 0, y: '100%' }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: '100%' }}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    className="fixed inset-0 z-50 bg-white dark:bg-slate-900"
                >
                    <CreatePost 
                        user={user} 
                        onSuccess={handleCreateSuccess} 
                        onCancel={handleCreateCancel}
                    />
                </motion.div>
             ) : appView === 'feed' ? (
               <motion.div
                 key="feed"
                 initial={{ opacity: 0 }}
                 animate={{ opacity: 1 }}
                 exit={{ opacity: 0 }}
                 transition={{ duration: 0.2 }}
               >
                 <MainFeed 
                    user={user} 
                    onPostClick={handlePostClick} 
                    onUserClick={handleUserClick}
                 />
               </motion.div>
             ) : appView === 'search' ? (
                <motion.div
                 key="search"
                 initial={{ opacity: 0 }}
                 animate={{ opacity: 1 }}
                 exit={{ opacity: 0 }}
                 transition={{ duration: 0.2 }}
               >
                 <SearchPage 
                    currentUser={user}
                    onPostClick={handlePostClick}
                    onUserClick={handleUserClick}
                 />
               </motion.div>
             ) : appView === 'messages' ? (
                 <motion.div
                    key="messages"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                 >
                     <ChatList 
                        currentUser={user}
                        onSelectChat={handleChatSelect}
                     />
                 </motion.div>
             ) : (
               <motion.div
                 key={`profile-${viewingProfileId || user.uid}`}
                 initial={{ opacity: 0 }}
                 animate={{ opacity: 1 }}
                 exit={{ opacity: 0 }}
                 transition={{ duration: 0.2 }}
               >
                 <UserProfile 
                    currentUser={user} 
                    targetUserId={viewingProfileId || user.uid}
                    onPostClick={handlePostClick} 
                    onChatStart={handleChatStart}
                 />
               </motion.div>
             )}
           </AnimatePresence>
        </main>

        {!isFullScreen && (
            <BottomNav 
                currentView={appView} 
                onNavigate={(view) => handleNavigate(view as AppView)} 
                onCreateClick={() => handleNavigate('create')}
            />
        )}

      </div>
    );
  }

  // Если пользователь не вошел
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#FDFDFD] dark:bg-slate-950 p-4 text-slate-800 dark:text-slate-100 transition-colors duration-200">
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] right-[-5%] w-96 h-96 bg-gray-200/50 dark:bg-slate-800/20 rounded-full blur-3xl opacity-60" />
        <div className="absolute bottom-[-10%] left-[-5%] w-[500px] h-[500px] bg-slate-100/50 dark:bg-slate-900/20 rounded-full blur-3xl opacity-60" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <AuthLayout>
          <div className="w-full relative">
            <AnimatePresence mode="wait" initial={false}>
              {authView === 'login' ? (
                <motion.div
                  key="login"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                >
                  <LoginForm onSwitchToRegister={toggleAuthView} />
                </motion.div>
              ) : (
                <motion.div
                  key="register"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                >
                  <RegisterForm onSwitchToLogin={toggleAuthView} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </AuthLayout>
      </div>
    </div>
  );
}