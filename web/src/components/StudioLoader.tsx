import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import type { Locale } from '../i18n';

interface Props {
  locale: Locale;
  onCancel: () => void;
}

const STEPS_EN = [
  'Preparing your workspace',
  'Loading modules & layout',
  'Connecting live preview',
  'Almost ready',
];

const STEPS_VI = [
  'Đang chuẩn bị không gian làm việc',
  'Đang tải các tính năng & bố cục',
  'Đang khởi chạy bản xem trước',
  'Sắp hoàn tất',
];

export function StudioLoader({ locale, onCancel }: Props) {
  const steps = locale === 'vi' ? STEPS_VI : STEPS_EN;
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setStepIdx((i) => (i + 1) % steps.length);
    }, 1400);
    return () => clearInterval(id);
  }, [steps.length]);

  return (
    <div className="editorial-dots relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-white px-6 text-[#0a0a0b]">
      {/* Subtle Top Sweeping Crimson Progress Line */}
      <div className="absolute inset-x-0 top-0 h-[3px] overflow-hidden bg-neutral-100">
        <motion.div
          className="h-full w-1/3 bg-[#E10613]"
          initial={{ x: '-100%' }}
          animate={{ x: '400%' }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      {/* Center Kinetic Emblem */}
      <div className="relative flex flex-col items-center">
        <div className="relative flex h-24 w-24 items-center justify-center">
          {/* Outer rotating dashed architectural ring */}
          <motion.svg
            className="absolute inset-0 h-full w-full"
            viewBox="0 0 96 96"
            animate={{ rotate: 360 }}
            transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
          >
            <circle
              cx="48"
              cy="48"
              r="44"
              fill="none"
              stroke="#e5e5e5"
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
          </motion.svg>

          {/* Inner counter-rotating crimson arc */}
          <motion.svg
            className="absolute inset-0 h-full w-full"
            viewBox="0 0 96 96"
            animate={{ rotate: -360 }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
          >
            <circle
              cx="48"
              cy="48"
              r="34"
              fill="none"
              stroke="#E10613"
              strokeWidth="2.5"
              strokeLinecap="square"
              strokeDasharray="54 160"
            />
          </motion.svg>

          {/* Core Crimson Square Emblem */}
          <motion.div
            animate={{ scale: [1, 1.07, 1] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="flex h-11 w-11 items-center justify-center bg-[#E10613] text-lg font-black text-white shadow-lg shadow-[#E10613]/25"
          >
            C
          </motion.div>
        </div>

        {/* Title */}
        <motion.h2
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 text-xl font-bold tracking-[-0.03em] text-[#0a0a0b]"
        >
          Core Studio
        </motion.h2>

        {/* Animated Status Phrase */}
        <div className="mt-2 h-5 overflow-hidden text-center">
          <AnimatePresence mode="wait">
            <motion.p
              key={stepIdx}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="text-xs font-medium text-neutral-500"
            >
              {steps[stepIdx]}…
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Segmented Progress Blocks */}
        <div className="mt-5 flex items-center gap-1.5">
          {[0, 1, 2, 3, 4].map((dot) => (
            <motion.span
              key={dot}
              className="h-1.5 w-6 bg-neutral-200"
              animate={{
                backgroundColor: ['#e5e5e5', '#E10613', '#0a0a0b', '#e5e5e5'],
              }}
              transition={{
                duration: 1.6,
                repeat: Infinity,
                delay: dot * 0.16,
                ease: 'easeInOut',
              }}
            />
          ))}
        </div>

        {/* Subtle Architectural Wireframe Preview Card */}
        <div className="mt-8 w-64 border border-neutral-200 bg-white/90 p-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-2">
            <div className="flex gap-1">
              <span className="h-1.5 w-1.5 bg-[#E10613]" />
              <span className="h-1.5 w-1.5 bg-neutral-300" />
              <span className="h-1.5 w-1.5 bg-neutral-300" />
            </div>
            <div className="h-1.5 w-12 animate-pulse bg-neutral-200" />
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <div className="col-span-1 space-y-1.5">
              <div className="h-2 w-full animate-pulse bg-neutral-200" />
              <div className="h-2 w-4/5 animate-pulse bg-neutral-100" />
              <div className="h-2 w-3/5 animate-pulse bg-neutral-100" />
            </div>
            <div className="col-span-2 grid grid-cols-2 gap-1.5">
              <div className="h-10 animate-pulse bg-neutral-100" />
              <div className="h-10 animate-pulse bg-neutral-100" />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="mt-7 text-xs font-medium text-neutral-400 underline-offset-4 transition hover:text-[#0a0a0b] hover:underline"
        >
          {locale === 'vi' ? 'Quay lại trang chủ' : 'Back to Home'}
        </button>
      </div>
    </div>
  );
}
