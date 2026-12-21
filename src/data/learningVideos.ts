export type VideoSubject = 'Deutsch' | 'Mathematik';

/**
 * Release catalogue, not the private source inventory. Never add private album
 * tokens, URLs or media until content and rights are verified. Local assets
 * require redistribution rights; a protected route must enforce server access.
 */
export interface VideoQuestion { prompt: string; options: readonly string[]; correctIndex: number; explanation: string; }

export interface LearningVideo {
  id: string;
  title: string;
  subject: VideoSubject;
  topic: string;
  level: string;
  durationSeconds: number;
  objective: string;
  summary: string;
  contentVerified: boolean;
  redistributionAuthorized: boolean;
  source: string;
  thumbnail: string;
  questions?: readonly VideoQuestion[];
}

export const learningVideos: readonly LearningVideo[] = [];

// Rights gate for public same-origin static delivery. Private sources are
// intentionally excluded, even if an album is accessible to an adult.
export function getReleasedVideos(entries: readonly LearningVideo[] = learningVideos) {
  return entries.filter(video =>
    video.contentVerified === true &&
    video.redistributionAuthorized === true &&
    /^\/learning-videos\/[a-zA-Z0-9_-]+\.(mp4|webm)$/.test(video.source) &&
    /^\/learning-videos\/[a-zA-Z0-9_-]+\.(webp|jpg|png)$/.test(video.thumbnail) &&
    Number.isFinite(video.durationSeconds) && video.durationSeconds > 0
  );
}
