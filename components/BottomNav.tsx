import React from 'react';
import { Home, PlusSquare, User, Search, MessageCircle } from 'lucide-react';
import { motion } from 'framer-motion';

interface BottomNavProps {
  currentView: 'feed' | 'profile' | 'create' | 'search' | 'messages';
  onNavigate: (view: 'feed' | 'profile' | 'search' | 'messages') => void;
  onCreateClick: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentView, onNavigate, onCreateClick }) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-t border-gray-100 dark:border-slate-800 pb-safe z-40 transition-colors">
      <div className="flex items-center justify-around h-[60px] max-w-md mx-auto px-2">
        
        {/* Home Button */}
        <button 
          onClick={() => onNavigate('feed')}
          className="p-3 relative group"
        >
          <Home 
            size={26} 
            strokeWidth={currentView === 'feed' ? 2.5 : 2}
            className={`transition-colors duration-200 ${currentView === 'feed' ? 'text-slate-900 dark:text-white' : 'text-gray-400 dark:text-slate-600 group-hover:text-gray-600 dark:group-hover:text-slate-400'}`} 
          />
          {currentView === 'feed' && (
             <motion.div layoutId="nav-dot" className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-slate-900 dark:bg-white rounded-full" />
          )}
        </button>

        {/* Search Button */}
        <button 
          onClick={() => onNavigate('search')}
          className="p-3 relative group"
        >
          <Search 
            size={26} 
            strokeWidth={currentView === 'search' ? 2.5 : 2}
            className={`transition-colors duration-200 ${currentView === 'search' ? 'text-slate-900 dark:text-white' : 'text-gray-400 dark:text-slate-600 group-hover:text-gray-600 dark:group-hover:text-slate-400'}`} 
          />
          {currentView === 'search' && (
             <motion.div layoutId="nav-dot" className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-slate-900 dark:bg-white rounded-full" />
          )}
        </button>

        {/* Create Post Button (Center) */}
        <button 
          onClick={onCreateClick}
          className="p-3 relative group"
        >
           <div className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl p-2 shadow-lg shadow-slate-900/20 dark:shadow-white/10 group-hover:scale-105 transition-transform">
              <PlusSquare size={24} strokeWidth={2.5} />
           </div>
        </button>

        {/* Messages Button */}
        <button 
          onClick={() => onNavigate('messages')}
          className="p-3 relative group"
        >
          <MessageCircle 
            size={26} 
            strokeWidth={currentView === 'messages' ? 2.5 : 2}
            className={`transition-colors duration-200 ${currentView === 'messages' ? 'text-slate-900 dark:text-white' : 'text-gray-400 dark:text-slate-600 group-hover:text-gray-600 dark:group-hover:text-slate-400'}`} 
          />
          {currentView === 'messages' && (
             <motion.div layoutId="nav-dot" className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-slate-900 dark:bg-white rounded-full" />
          )}
        </button>

        {/* Profile Button */}
        <button 
          onClick={() => onNavigate('profile')}
          className="p-3 relative group"
        >
          <User 
            size={26} 
            strokeWidth={currentView === 'profile' ? 2.5 : 2}
            className={`transition-colors duration-200 ${currentView === 'profile' ? 'text-slate-900 dark:text-white' : 'text-gray-400 dark:text-slate-600 group-hover:text-gray-600 dark:group-hover:text-slate-400'}`} 
          />
          {currentView === 'profile' && (
             <motion.div layoutId="nav-dot" className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-slate-900 dark:bg-white rounded-full" />
          )}
        </button>

      </div>
      {/* Safe area spacer for iPhones */}
      <div className="h-[env(safe-area-inset-bottom)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl" />
    </div>
  );
};