/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Loader2, UploadCloud } from 'lucide-react';
import { Language } from '../types';

export interface UploadProgressState {
  completed: number;
  total: number;
  currentFile?: string;
  projectName?: string;
  filePercent?: number;
}

interface UploadProgressOverlayProps {
  lang: Language;
  progress: UploadProgressState | null;
}

export default function UploadProgressOverlay({ lang, progress }: UploadProgressOverlayProps) {
  const isVisible = Boolean(progress && progress.total > 0);
  const overallPercent = progress && progress.total > 0
    ? Math.min(
        100,
        Math.round(
          ((progress.completed + (progress.filePercent || 0) / 100) / progress.total) * 100
        )
      )
    : 0;

  return (
    <AnimatePresence>
      {isVisible && progress && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] bg-brand-gray/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          id="upload_progress_overlay"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            className="bg-white rounded-2xl shadow-2xl border border-brand-primary/20 p-5 w-[min(92vw,440px)]"
          >
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-xl bg-brand-primary/10 text-brand-primary flex items-center justify-center shrink-0">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <UploadCloud className="w-4 h-4 text-brand-primary shrink-0" />
                  <p className="text-sm font-extrabold text-brand-gray">
                    {lang === 'ar' ? 'يرجى الانتظار حتى يكتمل رفع جميع الملفات' : 'Please wait until all files finish uploading'}
                  </p>
                </div>
                {progress.projectName && (
                  <p className="text-[11px] font-semibold text-brand-gray/50 mt-0.5 truncate">
                    {progress.projectName}
                  </p>
                )}
                <p className="text-xs font-bold text-brand-primary mt-1.5">
                  {lang === 'ar'
                    ? `جاري رفع الملف ${Math.min(progress.total, progress.completed + 1)} من ${progress.total}`
                    : `Uploading file ${Math.min(progress.total, progress.completed + 1)} of ${progress.total}`}
                    {` · ${overallPercent}%`}
                </p>
                {progress.currentFile && (
                  <p className="text-[11px] text-brand-gray/45 font-medium mt-0.5 truncate">
                    {lang === 'ar' ? 'الملف الحالي: ' : 'Current file: '}
                    {progress.currentFile}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-4 h-2.5 rounded-full bg-brand-bg overflow-hidden" id="upload_progress_bar_track">
              <motion.div
                className="h-full bg-brand-primary rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${overallPercent}%` }}
                transition={{ duration: 0.2 }}
                id="upload_progress_bar_fill"
              />
            </div>
            <p className="text-[11px] text-brand-gray/40 font-semibold mt-3">
              {lang === 'ar'
                ? 'لا تغلق هذه الصفحة. سيتم حفظ المشروع بعد اكتمال الرفع.'
                : 'Do not close this page. The project will be saved after upload completes.'}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
