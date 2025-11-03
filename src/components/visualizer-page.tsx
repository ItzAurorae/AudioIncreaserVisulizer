import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft, AlertCircle, Maximize, Moon, Sun, Upload, Volume2, FolderOpen, Play, Pause, SkipForward, SkipBack, List } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

interface AudioFile {
  file: File;
  name: string;
  url: string;
}

export default function VisualizerPage() {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  
  const [error, setError] = useState<string | null>(null);
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [centerImage, setCenterImage] = useState<HTMLImageElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [volume, setVolume] = useState(100);
  const [playlist, setPlaylist] = useState<AudioFile[]>([]);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const animationFrameRef = useRef<number>();
  const gainNodeRef = useRef<GainNode | null>(null);
  const beatHistoryRef = useRef<number[]>([]);
  const bassHistoryRef = useRef<number[]>([]);

  useEffect(() => {
    const img = new Image();
    img.src = "/itzaurorae.png";
    img.onload = () => setCenterImage(img);
  }, []);

  const stopCurrentAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    setIsPlaying(false);
    beatHistoryRef.current = [];
    bassHistoryRef.current = [];
  };

  const initAudioFromFile = (file: File) => {
    stopCurrentAudio();

    const audio = new Audio();
    audio.src = URL.createObjectURL(file);
    audio.crossOrigin = "anonymous";
    audioRef.current = audio;

    let ctx = audioContext;
    if (!ctx) {
      ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      setAudioContext(ctx);
    }

    // Create or reuse analyser
    let analyser = analyserRef.current;
    if (!analyser) {
      analyser = ctx.createAnalyser();
      analyser.fftSize = 4096; // Maximum resolution for best beat detection
      analyser.smoothingTimeConstant = 0.4; // Minimal smoothing for instant response
      analyserRef.current = analyser;
    }

    // Create or reuse gain node
    let gainNode = gainNodeRef.current;
    if (!gainNode) {
      gainNode = ctx.createGain();
      gainNodeRef.current = gainNode;
    }
    const gainValue = volume <= 100 ? volume / 100 : Math.pow(volume / 100, 2);
    gainNode.gain.value = gainValue;

    // Disconnect old source if exists
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch (e) {}
    }

    // Create new source and connect
    const source = ctx.createMediaElementSource(audio);
    sourceNodeRef.current = source;
    
    source.connect(gainNode);
    gainNode.connect(analyser);
    analyser.connect(ctx.destination);

    audio.play();
    setIsPlaying(true);
    animate(analyser);

    // Auto-play next track
    audio.onended = () => {
      if (playlist.length > 0) {
        playNext();
      }
    };
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const audioFiles: AudioFile[] = Array.from(files)
        .filter(f => f.type.startsWith('audio/'))
        .map(f => ({
          file: f,
          name: f.name,
          url: URL.createObjectURL(f)
        }));
      
      setPlaylist(audioFiles);
      setCurrentTrackIndex(0);
      if (audioFiles.length > 0) {
        initAudioFromFile(audioFiles[0].file);
      }
    }
  };

  const playTrack = (index: number) => {
    if (playlist[index]) {
      setCurrentTrackIndex(index);
      initAudioFromFile(playlist[index].file);
    }
  };

  const playNext = () => {
    const nextIndex = (currentTrackIndex + 1) % playlist.length;
    playTrack(nextIndex);
  };

  const playPrevious = () => {
    const prevIndex = currentTrackIndex === 0 ? playlist.length - 1 : currentTrackIndex - 1;
    playTrack(prevIndex);
  };

  const togglePlayPause = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.play();
        setIsPlaying(true);
      }
    }
  };

  const animate = (analyser: AnalyserNode) => {
    const canvas = canvasRef.current;
    if (!canvas || !analyser) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    const smoothedData = new Float32Array(analyser.frequencyBinCount);
    let beatPulse = 0;
    let lastBeatTime = 0;
    let beatIntensity = 0;

    const draw = () => {
      analyser.getByteFrequencyData(dataArray);

      // Enhanced beat detection with multiple frequency ranges
      const subBassRange = 5;
      const bassRange = 15;
      const lowMidRange = 30;
      
      let subBassSum = 0, bassSum = 0, lowMidSum = 0;
      
      for (let i = 0; i < subBassRange; i++) subBassSum += dataArray[i];
      for (let i = subBassRange; i < bassRange; i++) bassSum += dataArray[i];
      for (let i = bassRange; i < lowMidRange; i++) lowMidSum += dataArray[i];

      const subBassAvg = subBassSum / subBassRange;
      const bassAvg = bassSum / (bassRange - subBassRange);
      const lowMidAvg = lowMidSum / (lowMidRange - bassRange);
      const combinedBass = (subBassAvg * 1.5 + bassAvg + lowMidAvg * 0.5) / 3;

      // Track bass history
      bassHistoryRef.current.push(combinedBass);
      if (bassHistoryRef.current.length > 43) {
        bassHistoryRef.current.shift();
      }

      const bassHistoryAvg = bassHistoryRef.current.reduce((a, b) => a + b, 0) / bassHistoryRef.current.length;
      const currentTime = Date.now();
      
      // More sensitive beat detection
      if (combinedBass > bassHistoryAvg * 1.25 && currentTime - lastBeatTime > 100) {
        beatIntensity = Math.min((combinedBass / bassHistoryAvg) - 1, 1);
        beatPulse = 1 * beatIntensity;
        lastBeatTime = currentTime;
      }

      // Smooth decay
      beatPulse *= 0.88;

      // Advanced smoothing with frequency-dependent factors
      for (let i = 0; i < dataArray.length; i++) {
        const smoothFactor = i < 50 ? 0.3 : 0.5; // Less smoothing for bass
        smoothedData[i] = smoothedData[i] * smoothFactor + (dataArray[i] / 255) * (1 - smoothFactor);
      }

      // Premium gradient background
      const bgGradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, width);
      if (isDarkMode) {
        bgGradient.addColorStop(0, `rgba(15, 23, 42, ${1 - beatPulse * 0.1})`);
        bgGradient.addColorStop(0.5, `rgba(30, 41, 59, ${1 - beatPulse * 0.05})`);
        bgGradient.addColorStop(1, "rgb(15, 23, 42)");
      } else {
        bgGradient.addColorStop(0, `rgba(241, 245, 249, ${1 - beatPulse * 0.1})`);
        bgGradient.addColorStop(0.5, `rgba(226, 232, 240, ${1 - beatPulse * 0.05})`);
        bgGradient.addColorStop(1, "rgb(241, 245, 249)");
      }
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, width, height);

      const baseRadius = 130;
      const centerRadius = baseRadius + beatPulse * 20;

      // Premium spikes
      const numSpikes = 180;
      const angleStep = (Math.PI * 2) / numSpikes;
      const dataStep = Math.floor(dataArray.length / numSpikes);

      for (let i = 0; i < numSpikes; i++) {
        const angle = i * angleStep - Math.PI / 2;
        const dataIndex = Math.min(i * dataStep, dataArray.length - 1);
        
        const rawAmplitude = dataArray[dataIndex] / 255;
        const amplitude = smoothedData[dataIndex];
        
        // Dynamic spike calculation
        const beatBoost = beatPulse * 0.4;
        const frequencyFactor = 1 + Math.pow(dataIndex / dataArray.length, 0.7) * 0.8;
        const spikeLength = (amplitude + beatBoost) * 220 * frequencyFactor + 8;

        const startX = centerX + Math.cos(angle) * centerRadius;
        const startY = centerY + Math.sin(angle) * centerRadius;
        const endX = centerX + Math.cos(angle) * (centerRadius + spikeLength);
        const endY = centerY + Math.sin(angle) * (centerRadius + spikeLength);

        // Premium gradient
        const gradient = ctx.createLinearGradient(startX, startY, endX, endY);
        const hue = (dataIndex / dataArray.length) * 100 + 170 + beatPulse * 40;
        const saturation = 75 + rawAmplitude * 25;
        const lightness = isDarkMode ? 60 : 50;
        
        gradient.addColorStop(0, `hsla(${hue}, ${saturation}%, ${lightness + 10}%, ${0.98})`);
        gradient.addColorStop(0.4, `hsla(${hue}, ${saturation - 5}%, ${lightness}%, ${0.85 + amplitude * 0.1})`);
        gradient.addColorStop(0.7, `hsla(${hue}, ${saturation - 10}%, ${lightness - 5}%, ${0.7 + amplitude * 0.2})`);
        gradient.addColorStop(1, `hsla(${hue}, ${saturation - 15}%, ${lightness - 10}%, ${0.3 + amplitude * 0.5})`);

        const spikeWidth = 1.8 + amplitude * 7 + beatPulse * 3;
        
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = gradient;
        ctx.lineWidth = spikeWidth;
        ctx.lineCap = "round";
        ctx.stroke();

        // Premium glow
        if (amplitude > 0.25 || beatPulse > 0.2) {
          ctx.shadowBlur = 15 + amplitude * 25 + beatPulse * 20;
          ctx.shadowColor = `hsla(${hue}, ${saturation}%, ${lightness}%, ${(amplitude + beatPulse) * 0.8})`;
          ctx.stroke();
          ctx.shadowBlur = 0;
        }
      }

      // Center image with beat pulse
      if (centerImage) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(centerX, centerY, centerRadius, 0, Math.PI * 2);
        ctx.clip();
        
        const imageScale = 1 + beatPulse * 0.08;
        const imageSize = centerRadius * 2 * imageScale;
        const imageOffset = (imageSize - centerRadius * 2) / 2;
        
        ctx.drawImage(
          centerImage,
          centerX - centerRadius - imageOffset,
          centerY - centerRadius - imageOffset,
          imageSize,
          imageSize
        );
        ctx.restore();
      }

      // Premium outline
      ctx.beginPath();
      ctx.arc(centerX, centerY, centerRadius, 0, Math.PI * 2);
      
      const outlineGradient = ctx.createLinearGradient(centerX - centerRadius, centerY, centerX + centerRadius, centerY);
      if (isDarkMode) {
        outlineGradient.addColorStop(0, `rgba(59, 130, 246, ${0.9 + beatPulse * 0.1})`);
        outlineGradient.addColorStop(0.5, `rgba(147, 51, 234, ${0.9 + beatPulse * 0.1})`);
        outlineGradient.addColorStop(1, `rgba(59, 130, 246, ${0.9 + beatPulse * 0.1})`);
      } else {
        outlineGradient.addColorStop(0, `rgba(37, 99, 235, ${0.95})`);
        outlineGradient.addColorStop(0.5, `rgba(126, 34, 206, ${0.95})`);
        outlineGradient.addColorStop(1, `rgba(37, 99, 235, ${0.95})`);
      }
      
      ctx.strokeStyle = outlineGradient;
      ctx.lineWidth = 5 + beatPulse * 3;
      ctx.stroke();

      // Premium glow
      ctx.shadowBlur = 25 + beatPulse * 35;
      ctx.shadowColor = isDarkMode 
        ? `rgba(99, 102, 241, ${0.7 + beatPulse * 0.3})` 
        : `rgba(79, 70, 229, ${0.7 + beatPulse * 0.3})`;
      ctx.stroke();
      ctx.shadowBlur = 0;

      animationFrameRef.current = requestAnimationFrame(draw);
    };

    draw();
  };

  useEffect(() => {
    if (gainNodeRef.current) {
      const gainValue = volume <= 100 ? volume / 100 : Math.pow(volume / 100, 2);
      gainNodeRef.current.gain.value = gainValue;
    }
  }, [volume]);

  useEffect(() => {
    return () => {
      stopCurrentAudio();
      if (audioContext) {
        audioContext.close();
      }
      playlist.forEach(track => URL.revokeObjectURL(track.url));
    };
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const bgClass = isDarkMode 
    ? "bg-gradient-to-br from-slate-950 via-blue-950 to-slate-950" 
    : "bg-gradient-to-br from-slate-100 via-blue-100 to-slate-100";

  const currentTrack = playlist[currentTrackIndex];

  return (
    <div ref={containerRef} className={`min-h-screen ${bgClass} flex flex-col transition-colors duration-300`}>
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        onChange={handleFileUpload}
        className="hidden"
      />
      <input
        ref={folderInputRef}
        type="file"
        // @ts-ignore
        webkitdirectory=""
        directory=""
        multiple
        onChange={handleFileUpload}
        className="hidden"
      />

      {!isFullscreen && (
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <Button
              onClick={() => navigate("/")}
              variant="outline"
              className={`${isDarkMode ? 'bg-slate-900/50 border-blue-500/30 text-white hover:bg-slate-800/70 hover:text-white' : 'bg-white/50 border-blue-500/30 text-slate-900 hover:bg-white/70'}`}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            
            <h1 className={`text-2xl font-bold ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
              Audio Visualizer
            </h1>
            
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Sun className={`w-4 h-4 ${isDarkMode ? 'text-slate-500' : 'text-yellow-500'}`} />
                <Switch
                  checked={isDarkMode}
                  onCheckedChange={setIsDarkMode}
                  className="data-[state=checked]:bg-blue-600"
                />
                <Moon className={`w-4 h-4 ${isDarkMode ? 'text-blue-400' : 'text-slate-500'}`} />
              </div>

              <Button
                onClick={toggleFullscreen}
                variant="outline"
                className={`${isDarkMode ? 'bg-slate-900/50 border-blue-500/30 text-white hover:bg-slate-800/70 hover:text-white' : 'bg-white/50 border-blue-500/30 text-slate-900 hover:bg-white/70'}`}
              >
                <Maximize className="w-4 h-4 mr-2" />
                Wallpaper Mode
              </Button>
            </div>
          </div>

          <div className={`flex items-center gap-4 p-4 rounded-lg ${isDarkMode ? 'bg-slate-900/50 border border-blue-500/20' : 'bg-white/50 border border-blue-500/30'}`}>
            <div className="flex gap-2">
              <Button
                onClick={() => fileInputRef.current?.click()}
                variant="outline"
                size="sm"
                className={`${isDarkMode ? 'bg-slate-800/50 border-blue-500/30 text-white hover:bg-slate-700/70' : 'bg-white border-blue-500/30 text-slate-900 hover:bg-slate-50'}`}
              >
                <Upload className="w-4 h-4 mr-2" />
                Files
              </Button>
              <Button
                onClick={() => folderInputRef.current?.click()}
                variant="outline"
                size="sm"
                className={`${isDarkMode ? 'bg-slate-800/50 border-blue-500/30 text-white hover:bg-slate-700/70' : 'bg-white border-blue-500/30 text-slate-900 hover:bg-slate-50'}`}
              >
                <FolderOpen className="w-4 h-4 mr-2" />
                Folder
              </Button>
              {playlist.length > 0 && (
                <Sheet>
                  <SheetTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className={`${isDarkMode ? 'bg-slate-800/50 border-blue-500/30 text-white hover:bg-slate-700/70' : 'bg-white border-blue-500/30 text-slate-900 hover:bg-slate-50'}`}
                    >
                      <List className="w-4 h-4 mr-2" />
                      Playlist ({playlist.length})
                    </Button>
                  </SheetTrigger>
                  <SheetContent className={`${isDarkMode ? 'bg-slate-900 border-blue-500/30' : 'bg-white border-blue-500/30'}`}>
                    <SheetHeader>
                      <SheetTitle className={isDarkMode ? 'text-white' : 'text-slate-900'}>Playlist</SheetTitle>
                      <SheetDescription className={isDarkMode ? 'text-slate-400' : 'text-slate-600'}>
                        {playlist.length} tracks
                      </SheetDescription>
                    </SheetHeader>
                    <ScrollArea className="h-[calc(100vh-120px)] mt-4">
                      <div className="space-y-2">
                        {playlist.map((track, index) => (
                          <button
                            key={index}
                            onClick={() => playTrack(index)}
                            className={`w-full text-left p-3 rounded-lg transition-colors ${
                              index === currentTrackIndex
                                ? isDarkMode 
                                  ? 'bg-blue-600 text-white' 
                                  : 'bg-blue-500 text-white'
                                : isDarkMode
                                  ? 'bg-slate-800/50 text-slate-300 hover:bg-slate-800'
                                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              {index === currentTrackIndex && isPlaying && (
                                <Play className="w-3 h-3 fill-current" />
                              )}
                              <span className="text-sm truncate">{track.name}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </ScrollArea>
                  </SheetContent>
                </Sheet>
              )}
            </div>

            {playlist.length > 0 && (
              <div className="flex items-center gap-2">
                <Button
                  onClick={playPrevious}
                  variant="ghost"
                  size="sm"
                  className={isDarkMode ? 'text-white hover:bg-slate-800' : 'text-slate-900 hover:bg-slate-200'}
                >
                  <SkipBack className="w-4 h-4" />
                </Button>
                <Button
                  onClick={togglePlayPause}
                  variant="ghost"
                  size="sm"
                  className={isDarkMode ? 'text-white hover:bg-slate-800' : 'text-slate-900 hover:bg-slate-200'}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </Button>
                <Button
                  onClick={playNext}
                  variant="ghost"
                  size="sm"
                  className={isDarkMode ? 'text-white hover:bg-slate-800' : 'text-slate-900 hover:bg-slate-200'}
                >
                  <SkipForward className="w-4 h-4" />
                </Button>
              </div>
            )}

            <div className="flex-1 flex items-center gap-3">
              <Volume2 className={`w-5 h-5 ${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`} />
              <Slider
                value={[volume]}
                onValueChange={(v) => setVolume(v[0])}
                min={0}
                max={200}
                step={1}
                className="flex-1"
              />
              <span className={`text-sm font-semibold w-12 ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                {volume}%
              </span>
            </div>
          </div>

          {currentTrack && (
            <div className={`p-3 rounded-lg text-center ${isDarkMode ? 'bg-slate-900/30' : 'bg-white/30'}`}>
              <p className={`text-sm font-medium ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                Now Playing: {currentTrack.name}
              </p>
            </div>
          )}
        </div>
      )}

      {error && !isFullscreen && (
        <div className="px-6 pb-4">
          <Alert className="bg-red-900/30 border-red-500/50">
            <AlertCircle className="h-4 w-4 text-red-400" />
            <AlertDescription className="text-red-200">
              {error}
            </AlertDescription>
          </Alert>
        </div>
      )}

      <div className="flex-1 flex items-center justify-center p-6">
        <canvas
          ref={canvasRef}
          width={800}
          height={800}
          className={`rounded-2xl shadow-2xl shadow-blue-500/20 border ${isDarkMode ? 'border-blue-500/20' : 'border-blue-500/30'}`}
        />
      </div>

      {!isFullscreen && (
        <div className="p-6 text-center">
          <p className={`text-sm ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
            {isPlaying ? "🎵 Playing..." : "Upload audio files or a folder to start"}
          </p>
        </div>
      )}
    </div>
  );
}