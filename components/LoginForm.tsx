import React, { useState } from 'react';
import { Input } from './ui/Input';
import { Button } from './ui/Button';
import { Mail, Lock, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

interface LoginFormProps {
  onSwitchToRegister: () => void;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 }
};

export const LoginForm: React.FC<LoginFormProps> = ({ onSwitchToRegister }) => {
  const [identifier, setIdentifier] = useState(''); // Email or Username
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!identifier || !password) {
      setError('Пожалуйста, заполните все поля');
      return;
    }

    setIsLoading(true);
    
    try {
        let emailToLogin = identifier;

        // Проверяем, является ли ввод email-ом
        const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);

        if (!isEmail) {
            // Если это не email, ищем пользователя в Firestore по username
            const usersRef = collection(db, "users");
            
            // Пробуем найти по username
            const q = query(usersRef, where("username", "==", identifier));
            const querySnapshot = await getDocs(q);

            if (!querySnapshot.empty) {
                // Берем email первого найденного пользователя
                emailToLogin = querySnapshot.docs[0].data().email;
            } else {
                throw new Error("Пользователь с таким никнеймом не найден");
            }
        }

        // Выполняем вход через Email/Password
        await signInWithEmailAndPassword(auth, emailToLogin, password);
        // Здесь можно сделать редирект или изменить состояние авторизации в App.tsx

    } catch (err: any) {
        console.error("Ошибка входа:", err);
        
        if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
            setError('Неверный логин или пароль');
        } else if (err.message && (err.message.includes('Cloud Firestore API') || err.message.includes('permission-denied'))) {
            setError('Ошибка: Firestore API не включен. Пожалуйста, создайте базу данных в консоли Firebase.');
        } else if (err.code === 'unavailable') {
            setError('Проблема с подключением. Попробуйте позже.');
        } else {
            setError(err.message || 'Ошибка входа');
        }
    } finally {
        setIsLoading(false);
    }
  };

  return (
    <motion.div 
      className="space-y-8"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="space-y-2">
        <h2 className="text-3xl font-bold text-gray-900 dark:text-white tracking-tight">С возвращением</h2>
        <p className="text-gray-500 dark:text-gray-400 font-medium">
          Введите данные для входа
        </p>
      </motion.div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <motion.div variants={itemVariants} className="space-y-4">
            {error && (
            <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm font-medium border border-red-100 dark:border-red-900/30">
                {error}
            </div>
            )}

            <Input
                label="Логин"
                type="text"
                placeholder="Никнейм или Почта"
                icon={Mail}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
            />

            <div className="space-y-1">
                <Input
                    label="Пароль"
                    type="password"
                    placeholder="Введите пароль"
                    icon={Lock}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                />
                <div className="flex justify-end">
                    <a href="#" className="text-xs font-semibold text-gray-400 hover:text-gray-800 dark:text-gray-500 dark:hover:text-gray-300 transition-colors">
                        Забыли пароль?
                    </a>
                </div>
            </div>
        </motion.div>

        <motion.div variants={itemVariants} className="pt-2">
            <Button type="submit" fullWidth isLoading={isLoading} className="group">
                <span>Войти</span>
                <ArrowRight size={16} className="ml-2 opacity-50 group-hover:translate-x-1 transition-transform" />
            </Button>
        </motion.div>
      </form>

      <motion.div variants={itemVariants} className="text-center pt-4">
        <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">
          Нет аккаунта?{' '}
          <button
            onClick={onSwitchToRegister}
            className="text-gray-900 dark:text-white underline decoration-gray-300 dark:decoration-slate-600 underline-offset-4 hover:decoration-gray-900 dark:hover:decoration-white transition-all"
          >
            Создать аккаунт
          </button>
        </p>
      </motion.div>
    </motion.div>
  );
};