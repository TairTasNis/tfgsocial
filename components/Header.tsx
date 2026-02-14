import React, { useEffect, useState } from 'react';
import { User as FirebaseUser, signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { LogOut, Bell, Settings } from 'lucide-react';
import { Button } from './ui/Button';
import { SettingsModal } from './SettingsModal';

interface HeaderProps {
  user: FirebaseUser;
  onNavigate: (view: 'feed' | 'profile') => void;
  currentView: 'feed' | 'profile' | 'search' | 'create';
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

interface UserData {
  username: string;
  photoURL?: string;
  thumbnailURL?: string;
}

export const Header: React.FC<HeaderProps> = ({ user, onNavigate, currentView, theme, toggleTheme }) => {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    // Listen to the user's document in Firestore for real-time updates (avatar, username)
    const unsub = onSnapshot(doc(db, "users", user.uid), (doc) => {
        if (doc.exists()) {
            setUserData(doc.data() as UserData);
        }
    });
    return () => unsub();
  }, [user.uid]);

  const handleLogout = () => {
    signOut(auth);
  };

  return (
    <>
        <header className="sticky top-0 z-50 w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-gray-200 dark:border-slate-800 shadow-sm transition-all duration-200">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between">
            <button 
            onClick={() => onNavigate('feed')}
            className="flex items-center gap-2 hover:opacity-80 transition-opacity focus:outline-none group"
            >
            <span className="font-bold text-lg tracking-tight text-slate-900 dark:text-white">tfgsocial</span>
            </button>

            <div className="flex items-center gap-2">
                <button 
                    onClick={() => setIsSettingsOpen(true)}
                    className="p-2 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-colors"
                    title="Настройки"
                >
                    <Settings size={20} />
                </button>

                <button className="p-2 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-colors relative">
                    <Bell size={20} />
                    <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border border-white dark:border-slate-900"></span>
                </button>

                <Button 
                    variant="ghost" 
                    onClick={handleLogout} 
                    className="!p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full"
                    title="Выйти"
                >
                    <LogOut size={20} />
                </Button>
            </div>
        </div>
        </header>

        <SettingsModal 
            user={user}
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
            theme={theme}
            toggleTheme={toggleTheme}
        />
    </>
  );
};