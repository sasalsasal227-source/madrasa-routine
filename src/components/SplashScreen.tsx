import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { School, BookOpen, Sparkles } from 'lucide-react';

export default function SplashScreen() {
  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-slate-950 text-white overflow-hidden">
      {/* Background decorative elements */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.1 }}
        transition={{ duration: 1.5 }}
        className="absolute inset-0 pointer-events-none"
      >
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-600 rounded-full blur-[120px]" />
      </motion.div>

      <div className="relative z-10 flex flex-col items-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ 
            duration: 0.8,
            ease: [0.16, 1, 0.3, 1] 
          }}
          className="bg-blue-600 p-6 rounded-3xl shadow-2xl mb-8 shadow-blue-500/20"
        >
          <School className="w-16 h-16 text-white" />
        </motion.div>

        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.6 }}
          className="text-center"
        >
          <h1 className="text-4xl font-bold tracking-tight mb-2 font-sans italic">
            ISM Madrasa
          </h1>
          <div className="flex items-center justify-center gap-2 text-blue-400 font-mono text-sm tracking-widest uppercase">
            <Sparkles className="w-3 h-3" />
            <span>Nurturing Wisdom</span>
            <Sparkles className="w-3 h-3" />
          </div>
        </motion.div>

        {/* Loading bar */}
        <div className="mt-12 w-64 h-1 bg-slate-800 rounded-full overflow-hidden">
          <motion.div 
            initial={{ x: '-100%' }}
            animate={{ x: '0%' }}
            transition={{ 
              duration: 3, 
              ease: "easeInOut" 
            }}
            className="h-full w-full bg-gradient-to-r from-blue-600 to-indigo-400"
          />
        </div>
      </div>

      <motion.p 
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.5 }}
        transition={{ delay: 1, duration: 1 }}
        className="absolute bottom-12 text-xs font-mono tracking-widest text-slate-500 uppercase"
      >
        Initializing Learning Environment...
      </motion.p>
    </div>
  );
}
