import React, { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { X, Moon, Sun, Shield, MessageCircle, Save, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';

interface SettingsModalProps {
  user: User;
  isOpen: boolean;
  onClose: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ user, isOpen, onClose, theme, toggleTheme }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [privacy, setPrivacy] = useState('everyone'); // everyone, friends, nobody
  const [messageLimit, setMessageLimit] = useState(3); // Default limit

  useEffect(() => {
    if (isOpen) {
      const fetchSettings = async () => {
        setLoading(true);
        try {
            const userDoc = await getDoc(doc(db, "users", user.uid));
            if (userDoc.exists()) {
                const data = userDoc.data();
                if (data.privacySettings) {
                    setPrivacy(data.privacySettings.allowMessagesFrom || 'everyone');
                    setMessageLimit(data.privacySettings.messageRequestLimit || 3);
                }
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
      };
      fetchSettings();
    }
  }, [isOpen, user.uid]);

  const handleSave = async () => {
      setSaving(true);
      try {
          const userRef = doc(db, "users", user.uid);
          await updateDoc(userRef, {
              privacySettings: {
                  allowMessagesFrom: privacy,
                  messageRequestLimit: Number(messageLimit)
              }
          });
          onClose();
      } catch (e) {
          console.error("Error saving settings", e);
          alert("Не удалось сохранить настройки");
      } finally {
          setSaving(false);
      }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
        <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-gray-100 dark:border-slate-800"
        >
            <div className="px-6 py-4 border-b border-gray-100 dark:border-slate-800 flex justify-between items-center bg-gray-50/50 dark:bg-slate-900">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Настройки</h2>
                <button onClick={onClose} className="p-2 hover:bg-gray-200 dark:hover:bg-slate-800 rounded-full transition-colors">
                    <X size={20} className="text-gray-500" />
                </button>
            </div>

            {loading ? (
                <div className="p-10 flex justify-center">
                    <Loader2 className="animate-spin text-blue-500" size={32} />
                </div>
            ) : (
                <div className="p-6 space-y-8">
                    
                    {/* Theme Section */}
                    <div className="space-y-3">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                            <Sun size={14} /> Внешний вид
                        </label>
                        <div 
                            onClick={toggleTheme}
                            className="flex items-center justify-between p-4 bg-gray-50 dark:bg-slate-800 rounded-2xl cursor-pointer hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors border border-gray-100 dark:border-slate-700"
                        >
                            <span className="font-medium text-gray-900 dark:text-white">Тема оформления</span>
                            <div className="flex items-center gap-2 text-sm text-gray-500">
                                {theme === 'light' ? 'Светлая' : 'Темная'}
                                {theme === 'light' ? <Sun size={18} className="text-orange-500" /> : <Moon size={18} className="text-blue-400" />}
                            </div>
                        </div>
                    </div>

                    {/* Privacy Section */}
                    <div className="space-y-3">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                            <Shield size={14} /> Приватность чатов
                        </label>
                        <div className="bg-gray-50 dark:bg-slate-800 rounded-2xl p-4 border border-gray-100 dark:border-slate-700 space-y-3">
                            <p className="text-sm text-gray-500 mb-2">Кто может писать вам сообщения?</p>
                            
                            <label className="flex items-center gap-3 cursor-pointer">
                                <input 
                                    type="radio" 
                                    name="privacy" 
                                    value="everyone" 
                                    checked={privacy === 'everyone'} 
                                    onChange={(e) => setPrivacy(e.target.value)}
                                    className="w-5 h-5 text-slate-900 focus:ring-slate-900"
                                />
                                <span className="text-gray-900 dark:text-white font-medium">Все пользователи</span>
                            </label>

                            <label className="flex items-center gap-3 cursor-pointer">
                                <input 
                                    type="radio" 
                                    name="privacy" 
                                    value="friends" 
                                    checked={privacy === 'friends'} 
                                    onChange={(e) => setPrivacy(e.target.value)}
                                    className="w-5 h-5 text-slate-900 focus:ring-slate-900"
                                />
                                <div>
                                    <span className="text-gray-900 dark:text-white font-medium block">Только друзья</span>
                                    <span className="text-xs text-gray-400">Взаимная подписка</span>
                                </div>
                            </label>

                            <label className="flex items-center gap-3 cursor-pointer">
                                <input 
                                    type="radio" 
                                    name="privacy" 
                                    value="nobody" 
                                    checked={privacy === 'nobody'} 
                                    onChange={(e) => setPrivacy(e.target.value)}
                                    className="w-5 h-5 text-slate-900 focus:ring-slate-900"
                                />
                                <span className="text-gray-900 dark:text-white font-medium">Никто</span>
                            </label>
                        </div>
                    </div>

                    {/* Limits Section */}
                    <div className="space-y-3">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                            <MessageCircle size={14} /> Лимиты
                        </label>
                         <div className="bg-gray-50 dark:bg-slate-800 rounded-2xl p-4 border border-gray-100 dark:border-slate-700">
                             <div className="flex justify-between items-center mb-2">
                                <span className="text-sm font-medium text-gray-900 dark:text-white">Сообщений до ответа</span>
                                <input 
                                    type="number" 
                                    min="1" 
                                    max="10"
                                    value={messageLimit}
                                    onChange={(e) => setMessageLimit(Number(e.target.value))}
                                    className="w-16 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-600 rounded-lg px-2 py-1 text-center font-bold focus:outline-none focus:ring-2 focus:ring-slate-200"
                                />
                             </div>
                             <p className="text-xs text-gray-500 leading-relaxed">
                                Сколько сообщений подряд может отправить вам пользователь, пока вы не ответите.
                             </p>
                         </div>
                    </div>

                    <button 
                        onClick={handleSave}
                        disabled={saving}
                        className="w-full bg-slate-900 dark:bg-blue-600 text-white font-bold py-3.5 rounded-2xl hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-slate-200 dark:shadow-none"
                    >
                        {saving ? <Loader2 className="animate-spin" /> : <Save size={20} />}
                        Сохранить настройки
                    </button>
                </div>
            )}
        </motion.div>
    </div>
  );
};