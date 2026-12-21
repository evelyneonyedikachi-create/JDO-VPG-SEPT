import React, { useState } from 'react';
import type { LernwortItem } from '../types/lernwoerter';
import { getLernwortImage } from '../data/lernwortImages';

export default function LernwortVisual({ word, compact = false, contextSentence = '' }: { word: LernwortItem; compact?: boolean; contextSentence?: string }) {
  const visual = getLernwortImage(word, contextSentence);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const frame = compact
    ? 'w-24 sm:w-32 aspect-square shrink-0 rounded-2xl'
    : 'w-full max-w-[420px] aspect-square mx-auto rounded-3xl';

  // Do not announce the target word in the image alt text during recall tasks.
  // An unavailable asset must not prevent a learner from completing an exercise.
  if (!visual || failedSrc === visual.src) {
    return <div className={frame + ' flex items-center justify-center bg-slate-50 border border-slate-200 text-center p-2 text-slate-600'} role="status">Bild nicht verfügbar</div>;
  }
  return (
    <img
      src={visual.src}
      alt="Bildhinweis"
      width={visual.width}
      height={visual.height}
      loading={compact ? 'lazy' : 'eager'}
      decoding="async"
      draggable={false}
      onError={() => setFailedSrc(visual.src)}
      className={frame + ' object-contain bg-white border border-slate-200 shadow-sm'}
    />
  );
}
