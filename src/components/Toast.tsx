/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle, Download } from 'lucide-react';
import { Language } from '../types';

interface ToastProps {
  message: string;
  isVisible: boolean;
  onClose: () => void;
  lang: Language;
}

export default function Toast({ message, isVisible, onClose, lang }: ToastProps) {
  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(() => {
        onClose();
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [isVisible, onClose]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
          id="toast_wrapper"
        >
          <div 
            className={`flex items-center gap-3 bg-brand-dark-green text-white px-5 py-3.5 rounded-xl shadow-xl border border-white/10 pointer-events-auto min-w-[300px] justify-between`}
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            id="toast_body"
          >
            <div className="flex items-center gap-2.5">
              <div className="bg-white/20 p-1.5 rounded-lg shrink-0">
                <Download className="w-5 h-5 text-white animate-bounce" />
              </div>
              <span className="font-semibold text-sm tracking-wide">{message}</span>
            </div>
            
            <button 
              onClick={onClose}
              className="text-white/75 hover:text-white text-xs font-bold px-2 py-1 rounded hover:bg-white/10 transition-colors"
              id="toast_close_btn"
            >
              {lang === 'ar' ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
