import React, { InputHTMLAttributes, forwardRef } from 'react';
import { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: LucideIcon;
  fullWidth?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, icon: Icon, fullWidth = true, className = '', ...props }, ref) => {
    return (
      <div className={`${fullWidth ? 'w-full' : ''} group`}>
        {label && (
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 ml-1">
            {label}
          </label>
        )}
        <div className="relative">
          {Icon && (
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-gray-800 dark:group-focus-within:text-gray-200 transition-colors duration-200">
              <Icon size={18} strokeWidth={2} />
            </div>
          )}
          <input
            ref={ref}
            className={`
              block w-full rounded-2xl border-0
              bg-gray-50/80 dark:bg-slate-800/80 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500
              px-4 py-3.5
              focus:bg-white dark:focus:bg-slate-700 focus:ring-2 focus:ring-black/5 dark:focus:ring-white/5 focus:shadow-[0_0_0_4px_rgba(0,0,0,0.03)]
              outline-none
              transition-all duration-200 ease-out
              ${Icon ? 'pl-11' : ''}
              ${error ? 'bg-red-50/50 dark:bg-red-900/10 ring-2 ring-red-100 dark:ring-red-900/50 focus:ring-red-200' : ''}
              ${className}
            `}
            {...props}
          />
        </div>
        {error && (
          <motion.p 
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-2 ml-1 text-xs font-medium text-red-500"
          >
            {error}
          </motion.p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';