
import React, { useEffect, useRef } from 'react';
import Hls from 'hls.js';

interface VideoPlayerProps {
  src: string;
  poster?: string;
  channelName?: string;
  autoPlay?: boolean;
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({ src, poster, autoPlay = true }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  useEffect(() => {
    let hls: Hls;
    const video = videoRef.current;

    if (!video) return;

    const isHlsSource = src.includes('.m3u8') || (src.includes('/api/proxy') && !src.includes('.mp4') && !src.includes('.mkv'));
    const isNativeSource = src.includes('.mp4') || src.includes('.mkv');

    // Reset
    if (Hls.isSupported() && hlsRef.current) {
        hlsRef.current.destroy();
    }

    // --- HLS PLAYBACK (Live TV) ---
    if (isHlsSource && !isNativeSource && Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
      });
      hlsRef.current = hls;

      hls.loadSource(src);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (autoPlay) {
          video.play().catch(e => console.warn("Autoplay blocked:", e));
        }
      });
    } 
    // --- NATIVE PLAYBACK (Movies/Series) ---
    else {
        video.src = src;
        video.load();
        if (autoPlay) {
            // Attempt autoplay
            const playPromise = video.play();
            if (playPromise !== undefined) {
                playPromise.catch(() => {
                    // Autoplay prevented
                });
            }
        }
    }

    return () => {
      if (hls) hls.destroy();
    };
  }, [src, autoPlay]);

  return (
    <div className="w-full aspect-video bg-black rounded-none shadow-none border-none overflow-hidden">
      <video
        ref={videoRef}
        poster={poster}
        className="w-full h-full"
        controls
        playsInline
        webkit-playsinline="true"
        crossOrigin="anonymous" 
        style={{ backgroundColor: '#000' }}
      />
    </div>
  );
};

export default VideoPlayer;
