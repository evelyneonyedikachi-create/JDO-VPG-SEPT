/**
 * Progress Synchronization Service
 * Provides backend database persistence for user progress, enabling:
 * - Reliable cross-device continuity (e.g. tablet, laptop, phone)
 * - Safe protection against browser localStorage clearing
 * - Offline-first fallback: seamlessly updates localStorage immediately and syncs with backend in background
 */

export interface PersistedUserProgress {
  curriculum?: any;
  starsCount?: number;
  streakDays?: number;
  pointsState?: {
    pointsToday: number;
    pointsWeek: number;
    cumulativePoints: number;
    lastDate: string;
    rewardAnchor?:number;
    rewardVersion?:number;
  };
  skippedExercises?: any[];
  pausedSession?: any;
  miniExamHistory?: any[];
  mistakes?: any[];
  claimedRewards?: number[];
  completedExerciseRecords?: any[];
  storyData?: Record<string, string>;
  mathProgress?: any;
  lastSavedAt?: number;
  learningAnswers?: Record<string,any>;
}

export type SyncState = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export function familyCode(){return localStorage.getItem('jd_cloud_family_code')||'';}
export function setFamilyCode(code:string){localStorage.setItem('jd_cloud_family_code',code.trim());}
export function generateFamilyCode(){return Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');}
const answerKeys=['jd_igel_training_done_v1','jd_igel_training_drafts_v1','jd_igel_presentation_profile','jd_monkey_training_done_v1','jd_story_levels_done_v1','jd_monkey_training_drafts_v1','jd_story_levels_drafts_v1','jd_monkey_presentation_profile','jd_monkey_presentation_steps'];
export function collectLearningAnswers(){const out:Record<string,any>={};for(const k of answerKeys){try{const v=JSON.parse(localStorage.getItem(k)||'null');if(v&&typeof v==='object'&&!Array.isArray(v))for(const [id,value] of Object.entries(v))out[k+'::'+id]=value;}catch{}}return out;}
export function mergeLearningAnswers(values:Record<string,any>){for(const k of answerKeys){try{const old=JSON.parse(localStorage.getItem(k)||'{}');const next={...old};for(const [id,value] of Object.entries(values||{}))if(id.startsWith(k+'::'))next[id.slice(k.length+2)]=value;localStorage.setItem(k,JSON.stringify(next));}catch{}}}
let syncTimeout: NodeJS.Timeout | null = null;
let lastSyncState: SyncState = 'idle';
const listeners: Array<(state: SyncState) => void> = [];

export function subscribeSyncStatus(listener: (state: SyncState) => void) {
  listeners.push(listener);
  listener(lastSyncState);
  return () => {
    const idx = listeners.indexOf(listener);
    if (idx !== -1) listeners.splice(idx, 1);
  };
}

function updateSyncStatus(newState: SyncState) {
  lastSyncState = newState;
  listeners.forEach((l) => {
    try {
      l(newState);
    } catch (err) {
      console.warn('Listener error in updateSyncStatus:', err);
    }
  });
}

/**
 * Loads user progress from the backend.
 * Returns null if backend has no data or is unreachable.
 */
export async function fetchRemoteProgress(userId: string = 'jedidiah'): Promise<PersistedUserProgress | null> {
  if (typeof window === 'undefined' || !familyCode()) {updateSyncStatus('offline');return null;}
  try {
    updateSyncStatus('syncing');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const res = await fetch(`/api/progress/${encodeURIComponent(userId)}`, {
      signal: controller.signal,
      headers:{Authorization:'Bearer '+familyCode()},
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const json = await res.json();
      updateSyncStatus('synced');
      return json.data || null;
    } else {
      updateSyncStatus('offline');
      return null;
    }
  } catch (e) {
    console.warn('Backend progress fetch failed (using local cache):', e);
    updateSyncStatus('offline');
    return null;
  }
}

/**
 * Debounced backend save: writes to backend API without blocking the UI.
 */
export function queueProgressSync(payload: PersistedUserProgress, userId: string = 'jedidiah') {
  if (typeof window === 'undefined' || !familyCode()) {updateSyncStatus('offline');return;}
  if (syncTimeout) {
    clearTimeout(syncTimeout);
  }

  updateSyncStatus('syncing');

  syncTimeout = setTimeout(async () => {
    try {
      const res = await fetch(`/api/progress/${encodeURIComponent(userId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization:'Bearer '+familyCode() },
        body: JSON.stringify({...payload,learningAnswers:collectLearningAnswers()}),
      });

      if (res.ok) {
        const j=await res.json(); if(!j.success)throw Error('Save failed');
        if(j.data?.learningAnswers)mergeLearningAnswers(j.data.learningAnswers);
        updateSyncStatus('synced');
      } else {
        updateSyncStatus('offline');
      }
    } catch (err) {
      console.warn('Background sync to backend failed:', err);
      updateSyncStatus('offline');
    }
  }, 1200);
}
