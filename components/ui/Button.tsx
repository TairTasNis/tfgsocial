import React from 'react';
import { Loader2 } from 'lucide-react';
import { motion, HTMLMotionProps } from 'framer-motion';

interface ButtonProps extends HTMLMotionProps<"button"> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  isLoading?: boolean;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  isLoading = false,
  fullWidth = false,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles = "inline-flex items-center justify-center rounded-2xl font-semibold text-[15px] transition-all duration-200 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed";
  
  const variants = {
    primary: "bg-slate-900 text-white hover:bg-slate-800 hover:shadow-lg hover:shadow-slate-900/20 active:scale-[0.98]",
    secondary: "bg-gray-100 text-gray-900 hover:bg-gray-200 active:scale-[0.98]",
    outline: "border-2 border-gray-100 bg-transparent text-gray-700 hover:border-gray-200 hover:bg-gray-50 active:scale-[0.98]",
    ghost: "bg-transparent text-gray-600 hover:bg-gray-50 hover:text-gray-900",
  };

  const widthClass = fullWidth ? 'w-full' : '';
  const paddingClass = "px-6 py-3.5";

  return (
    <motion.button
      whileTap={{ scale: 0.98 }}
      className={`${baseStyles} ${variants[variant]} ${widthClass} ${paddingClass} ${className}`}
      disabled={isLoading || disabled}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      ) : children}
    </motion.button>
  );
};