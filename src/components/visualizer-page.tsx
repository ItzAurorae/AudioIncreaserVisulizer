import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft, AlertCircle, Maximize, Moon, Sun, Upload, Volume2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";

export default function VisualizerPage() {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [centerImage, setCenterImage] = useState<HTMLImageElement | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [volume, setVolume] = useState(100);
  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const animationFrameRef = useRef<number>();
  const gainNodeRef = useRef<GainNode | null>(null);

  useEffect(() => {
    // Load center image
    const img = new Image();
    img.src = "/itzaurorae.png";
    img.onload = () => setCenterImage(img);
  }, []);

  const initAudioFromFile = (file: File) => {
    const audio = new Audio();
    audio.src = URL.createObjectURL(file);
    audio.loop = true;
    audioRef.current = audio;
    setAudioFileName(file.name);

    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    setAudioContext(ctx);

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.8;

    const gainNode = ctx.createGain();
    // Apply exponential gain for values above 100%
    const gainValue = volume <= 100 ? volume / 100 : Math.pow(volume / 100, 2);
    gainNode.gain.value = gainValue;
    gainNodeRef.current = gainNode;

    const source = ctx.createMediaElementSource(audio);
    source.connect(gainNode);
    gainNode.connect(analyser);
    analyser.connect(ctx.destination);

    audio.play();
    setIsListening(true);
    animate(analyser);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      initAudioFromFile(file);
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

    const draw = () => {
      analyser.getByteFrequencyData(dataArray);

      // Clear canvas with theme-based background
      ctx.fillStyle = isDarkMode ? "rgb(15, 23, 42)" : "rgb(241, 245, 249)";
      ctx.fillRect(0, 0, width, height);

      const centerRadius = 120;

      // Draw spikes FIRST (behind the circle)
      const numSpikes = Math.min(dataArray.length, 128);
      const angleStep = (Math.PI * 2) / numSpikes;

      for (let i = 0; i < numSpikes; i++) {
        const angle = i * angleStep - Math.PI / 2;
        const amplitude = dataArray[i] / 255;
        const spikeLength = amplitude * 180 + 20;

        // Start from the outline edge
        const startX = centerX + Math.cos(angle) * centerRadius;
        const startY = centerY + Math.sin(angle) * centerRadius;
        const endX = centerX + Math.cos(angle) * (centerRadius + spikeLength);
        const endY = centerY + Math.sin(angle) * (centerRadius + spikeLength);

        // Theme-based gradient
        const gradient = ctx.createLinearGradient(startX, startY, endX, endY);
        if (isDarkMode) {
          gradient.addColorStop(0, `rgba(59, 130, 246, ${0.8 + amplitude * 0.2})`);
          gradient.addColorStop(1, `rgba(147, 197, 253, ${0.3 + amplitude * 0.4})`);
        } else {
          gradient.addColorStop(0, `rgba(37, 99, 235, ${0.9 + amplitude * 0.1})`);
          gradient.addColorStop(1, `rgba(59, 130, 246, ${0.5 + amplitude * 0.3})`);
        }

        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 3 + amplitude * 4;
        ctx.lineCap = "round";
        ctx.stroke();

        // Add glow to spikes
        if (amplitude > 0.5) {
          ctx.shadowBlur = 15;
          ctx.shadowColor = isDarkMode ? "rgba(59, 130, 246, 0.6)" : "rgba(59, 130, 246, 0.8)";
          ctx.stroke();
          ctx.shadowBlur = 0;
        }
      }

      // Draw center image with circular clip
      if (centerImage) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(centerX, centerY, centerRadius, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(
          centerImage,
          centerX - centerRadius,
          centerY - centerRadius,
          centerRadius * 2,
          centerRadius * 2
        );
        ctx.restore();
      }

      // Draw outline LAST (on top)
      ctx.beginPath();
      ctx.arc(centerX, centerY, centerRadius, 0, Math.PI * 2);
      ctx.strokeStyle = isDarkMode ? "rgba(59, 130, 246, 1)" : "rgba(37, 99, 235, 1)";
      ctx.lineWidth = 4;
      ctx.stroke();

      // Add glow to outline
      ctx.shadowBlur = 20;
      ctx.shadowColor = isDarkMode ? "rgba(59, 130, 246, 0.8)" : "rgba(37, 99, 235, 0.8)";
      ctx.stroke();
      ctx.shadowBlur = 0;

      animationFrameRef.current = requestAnimationFrame(draw);
    };

    draw();
  };

  useEffect(() => {
    if (gainNodeRef.current) {
      // Apply exponential gain curve for boost above 100%
      const gainValue = volume <= 100 ? volume / 100 : Math.pow(volume / 100, 2);
      gainNodeRef.current.gain.value = gainValue;
    }
  }, [volume]);

  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (audioContext) {
        audioContext.close();
      }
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

  return (
    <div ref={containerRef} className={`min-h-screen ${bgClass} flex flex-col transition-colors duration-300`}>
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Header - hide in fullscreen */}
      {!isFullscreen && (
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <Button
              onClick={() => navigate("/")}
              variant="outline"
              className={`${isDarkMode ? 'bg-slate-900/50 border-blue-500/30 text-white hover:bg-slate-800/70 hover:text-white' : 'bg-white/50 border-blue-500/30 text-slate-900 hover:bg-white/70'}`}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Settings
            </Button>
            
            <h1 className={`text-2xl font-bold ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
              Audio Visualizer
            </h1>
            
            <div className="flex items-center gap-4">
              {/* Theme Toggle */}
              <div className="flex items-center gap-2">
                <Sun className={`w-4 h-4 ${isDarkMode ? 'text-slate-500' : 'text-yellow-500'}`} />
                <Switch
                  checked={isDarkMode}
                  onCheckedChange={setIsDarkMode}
                  className="data-[state=checked]:bg-blue-600"
                />
                <Moon className={`w-4 h-4 ${isDarkMode ? 'text-blue-400' : 'text-slate-500'}`} />
              </div>

              {/* Fullscreen Button */}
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

          {/* Audio Controls */}
          <div className={`flex items-center gap-4 p-4 rounded-lg ${isDarkMode ? 'bg-slate-900/50 border border-blue-500/20' : 'bg-white/50 border border-blue-500/30'}`}>
            <Button
              onClick={() => fileInputRef.current?.click()}
              variant="outline"
              className={`${isDarkMode ? 'bg-slate-800/50 border-blue-500/30 text-white hover:bg-slate-700/70' : 'bg-white border-blue-500/30 text-slate-900 hover:bg-slate-50'}`}
            >
              <Upload className="w-4 h-4 mr-2" />
              {audioFileName || "Upload Audio"}
            </Button>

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
        </div>
      )}

      {/* Error Alert */}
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

      {/* Visualizer Canvas */}
      <div className="flex-1 flex items-center justify-center p-6">
        <canvas
          ref={canvasRef}
          width={700}
          height={700}
          className={`rounded-2xl shadow-2xl shadow-blue-500/20 border ${isDarkMode ? 'border-blue-500/20' : 'border-blue-500/30'}`}
        />
      </div>

      {/* Info Footer - hide in fullscreen */}
      {!isFullscreen && (
        <div className="p-6 text-center">
          <p className={`text-sm ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
            {isListening ? "🎵 Playing audio..." : "Upload an audio file to start"}
          </p>
          <p className={`text-xs mt-2 ${isDarkMode ? 'text-slate-500' : 'text-slate-500'}`}>
            Click "Wallpaper Mode" for fullscreen experience
          </p>
        </div>
      )}
    </div>
  );
}