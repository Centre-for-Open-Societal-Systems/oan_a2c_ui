'use client';

import { useKnownText } from '@/i18n/useKnownText';
import { useAppSelector } from '@/store/hooks';
import { Mic, Pause, Play } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { selectCallDetails, type CallDetail } from '../store/newLeadSlice';

const PLAYBACK_SPEEDS = [1, 1.25, 1.5, 2] as const;

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function isIvrOrMissedCall(status: string): boolean {
  const normalized = status.trim().toLowerCase();
  return normalized === 'ivr' || normalized === 'missed call';
}

function pickLatestVoiceNote(callDetails: CallDetail[]): CallDetail | null {
  const candidates = callDetails.filter((call) => isIvrOrMissedCall(call.status));
  if (candidates.length === 0) return null;

  let latest = candidates[0]!;
  let latestTime = latest.receivedAt ? Date.parse(latest.receivedAt) : Number.NaN;

  for (let i = 1; i < candidates.length; i += 1) {
    const current = candidates[i]!;
    const currentTime = current.receivedAt ? Date.parse(current.receivedAt) : Number.NaN;
    if (Number.isFinite(currentTime) && (!Number.isFinite(latestTime) || currentTime >= latestTime)) {
      latest = current;
      latestTime = currentTime;
    } else if (!Number.isFinite(currentTime) && !Number.isFinite(latestTime)) {
      latest = current;
    }
  }

  return latest.voiceNoteUrl ? latest : null;
}

export function VoiceNoteCard() {
  const tx = useTranslations('app');
  const known = useKnownText();
  const locale = useLocale();
  const callDetails = useAppSelector(selectCallDetails);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const latestVoiceNote = useMemo(() => pickLatestVoiceNote(callDetails), [callDetails]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [hasError, setHasError] = useState(false);

  const speed = PLAYBACK_SPEEDS[speedIndex] ?? 1;
  const speedLabel = `${speed.toFixed(speed % 1 === 0 ? 1 : 2)}x`;
  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setHasError(false);
    setSpeedIndex(0);
  }, [latestVoiceNote?.voiceNoteUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed, latestVoiceNote?.voiceNoteUrl]);

  if (!latestVoiceNote?.voiceNoteUrl) {
    return null;
  }

  const formattedDate = (() => {
    if (!latestVoiceNote.receivedAt) return latestVoiceNote.timing;
    const parsed = Date.parse(latestVoiceNote.receivedAt);
    if (!Number.isFinite(parsed)) return latestVoiceNote.timing;
    try {
      return new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(parsed));
    } catch {
      return latestVoiceNote.timing;
    }
  })();

  const handleTogglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      return;
    }
    try {
      setHasError(false);
      await audio.play();
    } catch {
      setHasError(true);
      setIsPlaying(false);
    }
  };

  const handleSeek = (event: ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(event.target.value);
    setCurrentTime(nextTime);
    if (audioRef.current && Number.isFinite(nextTime)) {
      audioRef.current.currentTime = nextTime;
    }
  };

  const handleCycleSpeed = () => {
    setSpeedIndex((prev) => (prev + 1) % PLAYBACK_SPEEDS.length);
  };

  return (
    <section
      aria-label={tx('voiceNote')}
      className="flex flex-col gap-4 p-5 sm:p-6 w-full bg-white border border-line-soft shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] rounded-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 w-full">
        <h2 className="font-inter font-semibold text-lg leading-7 flex items-center gap-2 text-ink">
          <Mic size={20} className="text-muted shrink-0" aria-hidden="true" />
          {tx('voiceNote')}
        </h2>
        <span className="font-inter text-xs sm:text-sm text-muted">
          {tx('recordedViaSourceDate', { source: known(latestVoiceNote.status), date: formattedDate })}
        </span>
      </div>

      <audio
        ref={audioRef}
        src={latestVoiceNote.voiceNoteUrl}
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onError={() => {
          setHasError(true);
          setIsPlaying(false);
        }}
      />

      <div className="flex items-center gap-3 sm:gap-4 px-4 py-3.5 w-full bg-surface-soft border border-line-soft rounded-xl">
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? tx('pauseVoiceNote') : tx('playVoiceNote')}
          className="w-10 h-10 rounded-full bg-brand-green hover:bg-brand-green-dark text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-green focus-visible:ring-offset-2"
        >
          {isPlaying ? (
            <Pause size={18} fill="currentColor" aria-hidden="true" />
          ) : (
            <Play size={18} fill="currentColor" className="ml-0.5" aria-hidden="true" />
          )}
        </button>

        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <span className="font-inter text-sm font-semibold text-ink truncate">
            {tx('farmerInquiryAudio')}
          </span>
          <input
            type="range"
            min={0}
            max={duration > 0 ? duration : 0}
            step={0.1}
            value={Math.min(currentTime, duration > 0 ? duration : 0)}
            disabled={duration <= 0}
            onChange={handleSeek}
            aria-label={tx('voiceNoteProgress')}
            aria-valuetext={`${formatDuration(currentTime)} / ${formatDuration(duration)}`}
            className="w-full h-1.5 rounded-full appearance-none cursor-pointer disabled:cursor-not-allowed accent-brand-green focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-green focus-visible:ring-offset-2"
            style={{
              background: `linear-gradient(to right, var(--color-brand-green) ${progressPercent}%, var(--color-line-soft) ${progressPercent}%)`,
            }}
          />
        </div>

        <span
          className="font-mono text-xs sm:text-sm tabular-nums text-muted whitespace-nowrap shrink-0"
          aria-live="off"
        >
          {formatDuration(currentTime)} / {formatDuration(duration)}
        </span>

        <button
          type="button"
          onClick={handleCycleSpeed}
          aria-label={tx('playbackSpeed', { speed: speedLabel })}
          className="px-2.5 py-1 rounded-md border border-line-strong bg-white text-ink text-xs font-semibold hover:bg-surface-soft transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-green focus-visible:ring-offset-2"
        >
          {speedLabel}
        </button>
      </div>

      {hasError && (
        <p role="alert" className="text-xs text-icon-red">
          {tx('voiceNoteLoadError')}
        </p>
      )}
    </section>
  );
}
