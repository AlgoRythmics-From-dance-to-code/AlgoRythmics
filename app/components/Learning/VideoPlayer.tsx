'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useAnalytics } from '../../hooks/useAnalytics';
import { useAlgorithmStore } from '../../store/useAlgorithmStore';
import { useLocale } from '../../i18n/LocaleProvider';
import { useReportMascotScreen } from '../Course/MascotScreenContext';

interface VideoPlayerProps {
  youtubeId: string;
  algorithmId: string;
  title?: string;
}

function extractYouTubeId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('placeholder_')) return trimmed;
  try {
    if (trimmed.includes('://')) {
      const url = new URL(trimmed);
      if (url.hostname.includes('youtu.be')) {
        return url.pathname.replace(/^\//, '').split('/')[0] || '';
      }
      const v = url.searchParams.get('v');
      if (v) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      const embedIdx = parts.indexOf('embed');
      if (embedIdx !== -1 && parts[embedIdx + 1]) return parts[embedIdx + 1];
    }
  } catch {
    // Fall back to raw value
  }
  return trimmed;
}

export default function VideoPlayer({ youtubeId, algorithmId, title }: VideoPlayerProps) {
  const { t } = useLocale();
  const normalizedYoutubeId = extractYouTubeId(youtubeId);
  const [loadedVideoId, setLoadedVideoId] = useState<string | null>(null);
  const isLoading = loadedVideoId !== normalizedYoutubeId;
  const { updateProgress, trackEvent } = useAnalytics(algorithmId, 'video');
  const algoProgress = useAlgorithmStore((s) => s.algorithmProgress[algorithmId]);

  const lastTickRef = useRef(Date.now());
  const isWatched = algoProgress?.videoWatched || false;
  const isWatchedRef = useRef(isWatched);

  useEffect(() => {
    isWatchedRef.current = isWatched;
  }, [isWatched]);

  const progressRef = useRef(algoProgress);
  useEffect(() => {
    progressRef.current = algoProgress;
  }, [algoProgress]);

  // If youtubeId is missing or a placeholder, show a message instead of a broken iframe
  const isPlaceholder = !normalizedYoutubeId || normalizedYoutubeId.startsWith('placeholder_');

  // Mark as watched 10 seconds after opening a real video (or 3s for missing/placeholder videos so courses don't soft-lock)
  useEffect(() => {
    // Reset the last tick at the start of the effect
    lastTickRef.current = Date.now();
    trackEvent('video_enter', { youtubeId: normalizedYoutubeId, isWatched: isWatchedRef.current });

    const timer = setTimeout(
      () => {
        trackEvent('video_watched_10s', {
          youtubeId: normalizedYoutubeId,
          isPlaceholder,
        });
        updateProgress({
          videoWatched: true,
          videoCompletedAt: new Date().toISOString(),
        });
      },
      isPlaceholder ? 3000 : 10000,
    ); // 10 seconds of "watching" is enough to count

    return () => {
      clearTimeout(timer);
      const delta = Date.now() - lastTickRef.current;
      trackEvent('video_exit', { youtubeId: normalizedYoutubeId, durationWatched: delta });
      const currentTotal = progressRef.current?.videoWatchTimeMs || 0;
      updateProgress({
        videoWatchTimeMs: currentTotal + delta,
      });
    };
  }, [algorithmId, updateProgress, trackEvent, normalizedYoutubeId, isPlaceholder]);

  useReportMascotScreen(
    'video',
    React.useMemo(
      () => ({
        algorithmId,
        youtubeId: normalizedYoutubeId,
        title,
        isWatched,
      }),
      [algorithmId, normalizedYoutubeId, title, isWatched],
    ),
    isWatched,
  );

  return (
    <div
      data-mascot-anchor="video-player"
      className="w-full max-w-[1000px] mx-auto overflow-hidden rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 bg-black aspect-video relative group"
    >
      {isPlaceholder ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-neutral-900 p-8 text-center">
          <div className="w-16 h-16 mb-4 rounded-full bg-[#269984] flex items-center justify-center">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="white">
              <polygon points="5,3 19,12 5,21" />
            </svg>
          </div>
          <h3 className="font-montserrat font-bold text-xl mb-2">
            {t('videos.placeholder_title')}
          </h3>
          <p className="font-montserrat text-gray-400 text-sm max-w-md">
            {t('videos.placeholder_desc').replace('{title}', title || t('common.algorithm'))}
          </p>
          <div className="mt-4 text-xs text-[#269984] font-mono p-2 bg-black/30 rounded">
            ID: {normalizedYoutubeId || 'none'}
          </div>
        </div>
      ) : (
        <>
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-black z-10">
              <div className="w-10 h-10 border-4 border-[#269984] border-t-transparent rounded-full animate-spin"></div>
            </div>
          )}
          <iframe
            key={normalizedYoutubeId}
            src={`https://www.youtube.com/embed/${encodeURIComponent(normalizedYoutubeId)}?autoplay=0&rel=0&modestbranding=1`}
            title={title || 'Algorithm Video'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 w-full h-full border-0"
            onLoad={() => setLoadedVideoId(normalizedYoutubeId)}
          ></iframe>
        </>
      )}
    </div>
  );
}
