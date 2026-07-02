import React from 'react';

interface LoadingProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

const Loading: React.FC<LoadingProps> = ({ size = 'md', label }) => {
  const sizeClasses = {
    sm: 'w-5 h-5 border-2',
    md: 'w-8 h-8 border-3',
    lg: 'w-12 h-12 border-4'
  };

  return (
    <div className="flex flex-col items-center justify-center space-y-3">
      <div className={`${sizeClasses[size]} border-blue-500/20 border-t-blue-500 rounded-full animate-spin`}></div>
      {label && <p className="text-sm text-gray-400 font-medium animate-pulse">{label}</p>}
    </div>
  );
};

export default Loading;