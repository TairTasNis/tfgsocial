import React, { useState } from 'react';
import { Input } from './ui/Input';
import { Button } from './ui/Button';
import { 
  ArrowRight, 
  Mail, 
  User, 
  Calendar, 
  Lock, 
  AtSign,
  ChevronLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, setDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

interface RegisterFormProps {
  onSwitchToLogin: () => void;
}

type Step = 'email_input' | 'details_input';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.1 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 }
};

export const RegisterForm: React.FC<RegisterFormProps> = ({ onSwitchToLogin }) => {
  const [step, setStep] = useState<Step>('email_input');
  const [isLoading, setIsLoading] = useState(false);
  
  const [formData, setFormData] = useState({
    email: '',
    firstName: '',
    lastName: '',
    dob: '',
    username: '',
    password: '',
    confirmPassword: ''
  });

  const [error, setError] = useState('');

  // STEP 1: Email Input
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setError('Пожалуйста, введите корректный Email');
      return;
    }

    setIsLoading(true);
    // Имитация проверки, реальная проверка будет на следующем шаге
    setTimeout(() => {
        setIsLoading(false);
        setStep('details_input');
    }, 500);
  };

  // STEP 2: Complete Registration
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (formData.password !== formData.confirmPassword) {
      setError('Пароли не совпадают');
      return;
    }
    if (!formData.firstName || !formData.lastName || !formData.username || !formData.dob) {
        setError('Заполните все обязательные поля');
        return;
    }
    if (formData.password.length < 6) {
        setError('Пароль должен быть не менее 6 символов');
        return;
    }

    setError('');
    setIsLoading(true);

    try {
      // 1. Проверка уникальности никнейма в Firestore
      // Если Firestore не включен, здесь упадет ошибка
      const usersRef = collection(db, "users");
      const q = query(usersRef, where("username", "==", formData.username));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        throw new Error("Этот никнейм уже занят");
      }

      // 2. Создание пользователя в Auth
      const userCredential = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
      const user = userCredential.user;

      // 3. Обновление профиля
      await updateProfile(user, {
        displayName: `${formData.firstName} ${formData.lastName}`
      });

      // 4. Сохранение данных в Firestore
      await setDoc(doc(db, "users", user.uid), {
        uid: user.uid,
        username: formData.username,
        email: formData.email,
        firstName: formData.firstName,
        lastName: formData.lastName,
        dob: formData.dob,
        createdAt: new Date().toISOString()
      });

      alert('Аккаунт успешно создан!');
      onSwitchToLogin();

    } catch (err: any) {
      console.error("Ошибка регистрации:", err);
      
      if (err.code === 'auth/email-already-in-use') {
        setError('Этот Email уже зарегистрирован');
      } else if (err.message && (err.message.includes('Cloud Firestore API') || err.message.includes('permission-denied'))) {
        setError('Ошибка настройки: База данных Firestore не включена в консоли Firebase.');
      } else if (err.code === 'unavailable') {
        setError('Нет соединения с сервером. Проверьте интернет.');
      } else {
        setError(err.message || 'Ошибка при регистрации');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  return (
    <div className="space-y-6">
      <motion.div 
        layout
        className="space-y-2"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h2 className="text-3xl font-bold text-gray-900 dark:text-white tracking-tight">Регистрация</h2>
        <p className="text-gray-500 dark:text-gray-400 font-medium">
          {step === 'email_input' && 'Начнем с вашей почты'}
          {step === 'details_input' && 'Расскажите немного о себе'}
        </p>
      </motion.div>

      {error && (
        <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm font-medium border border-red-100 dark:border-red-900/30"
        >
          {error}
        </motion.div>
      )}

      <AnimatePresence mode="wait">
        
        {step === 'email_input' && (
          <motion.form
            key="step1"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            exit={{ opacity: 0, x: -20 }}
            onSubmit={handleEmailSubmit}
            className="space-y-6"
          >
            <motion.div variants={itemVariants}>
                <Input
                label="Email"
                name="email"
                type="email"
                placeholder="hello@example.com"
                icon={Mail}
                value={formData.email}
                onChange={handleChange}
                autoFocus
                className="text-lg"
                />
            </motion.div>
            <motion.div variants={itemVariants}>
                <Button type="submit" fullWidth isLoading={isLoading} className="group">
                    Продолжить 
                    <ArrowRight size={18} className="ml-2 opacity-50 group-hover:translate-x-1 transition-transform" />
                </Button>
            </motion.div>
          </motion.form>
        )}

        {step === 'details_input' && (
          <motion.form
            key="step2"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            exit={{ opacity: 0, x: -20 }}
            onSubmit={handleRegister}
            className="space-y-4"
          >
             {/* Read-only Email display */}
             <motion.div variants={itemVariants} className="relative opacity-60">
                 <Input
                    label="Email"
                    value={formData.email}
                    disabled
                    icon={Mail}
                    className="bg-gray-100 dark:bg-slate-800 cursor-not-allowed"
                 />
                 <button 
                    type="button" 
                    onClick={() => setStep('email_input')}
                    className="absolute right-3 top-[34px] text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                 >
                    Изменить
                 </button>
             </motion.div>

            <motion.div variants={itemVariants} className="grid grid-cols-2 gap-4">
              <Input
                label="Имя"
                name="firstName"
                placeholder="Иван"
                icon={User}
                value={formData.firstName}
                onChange={handleChange}
              />
              <Input
                label="Фамилия"
                name="lastName"
                placeholder="Иванов"
                icon={User}
                value={formData.lastName}
                onChange={handleChange}
              />
            </motion.div>

            <motion.div variants={itemVariants}>
                <Input
                label="Никнейм"
                name="username"
                placeholder="@username"
                icon={AtSign}
                value={formData.username}
                onChange={handleChange}
                />
            </motion.div>

            <motion.div variants={itemVariants}>
                <Input
                label="Дата рождения"
                name="dob"
                type="date"
                icon={Calendar}
                value={formData.dob}
                onChange={handleChange}
                />
            </motion.div>

            <motion.div variants={itemVariants} className="grid grid-cols-2 gap-4">
                <Input
                label="Пароль"
                name="password"
                type="password"
                placeholder="••••••"
                icon={Lock}
                value={formData.password}
                onChange={handleChange}
                />
                <Input
                label="Подтверждение"
                name="confirmPassword"
                type="password"
                placeholder="••••••"
                icon={Lock}
                value={formData.confirmPassword}
                onChange={handleChange}
                />
            </motion.div>

            <motion.div variants={itemVariants} className="pt-2 flex gap-3">
                 <Button type="button" variant="secondary" onClick={() => setStep('email_input')} className="w-14 px-0 shrink-0">
                    <ChevronLeft size={20} />
                </Button>
                <Button type="submit" fullWidth isLoading={isLoading} className="group">
                    Завершить
                    <ArrowRight size={18} className="ml-2 opacity-50 group-hover:translate-x-1 transition-transform" />
                </Button>
            </motion.div>
          </motion.form>
        )}
      </AnimatePresence>

      <motion.div 
        layout
        className="text-center pt-2 border-t border-gray-100 dark:border-slate-800 mt-6"
      >
        <p className="text-sm text-gray-500 dark:text-gray-400 font-medium mt-4">
          Уже есть аккаунт?{' '}
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="text-gray-900 dark:text-white underline decoration-gray-300 dark:decoration-slate-600 underline-offset-4 hover:decoration-gray-900 dark:hover:decoration-white transition-all"
          >
            Войти
          </button>
        </p>
      </motion.div>
    </div>
  );
};