import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AlertDialog, AlertDialogTrigger } from "./ui/alert-dialog";
import { Volume2, VolumeX } from "lucide-react";

export default function SettingsPage() {
  const navigate = useNavigate();
  const [volume, setVolume] = useState(50);
  const [boostEnabled, setBoostEnabled] = useState(false);

  const handleVolumeChange = (value: number[]) => {
    const newVolume = value[0];
    if (!boostEnabled && newVolume > 100) {
      setVolume(100);
    } else {
      setVolume(newVolume);
    }
  };

  const handleBoostToggle = (checked: boolean) => {
    setBoostEnabled(checked);
    if (!checked && volume > 100) {
      setVolume(100);
    }
  };

  const maxVolume = boostEnabled ? 150 : 100;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-purple-950 to-slate-950 flex items-center justify-center p-6">
      <Card className="w-full max-w-md bg-slate-900/80 border-purple-500/30 backdrop-blur-sm">
        <CardHeader className="space-y-2">
          <CardTitle className="text-3xl font-bold text-white flex items-center gap-3">
            {volume === 0 ? (
              <VolumeX className="w-8 h-8 text-purple-400" />
            ) : (
              <Volume2 className="w-8 h-8 text-purple-400" />
            )}
            Volume Control
          </CardTitle>
          <CardDescription className="text-slate-400">
            Adjust system volume and enable boost mode
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
          {/* Volume Slider */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="volume" className="text-lg text-white">
                Volume Level
              </Label>
              <span className="text-2xl font-bold text-purple-400">
                {volume}%
              </span>
            </div>
            <Slider
              id="volume"
              min={0}
              max={maxVolume}
              step={1}
              value={[volume]}
              onValueChange={handleVolumeChange}
              className="cursor-pointer"
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>0%</span>
              <span>{maxVolume}%</span>
            </div>
          </div>

          {/* Boost Toggle */}
          <div className="flex items-center justify-between p-4 rounded-lg bg-slate-800/50 border border-purple-500/20">
            <div className="space-y-1">
              <Label
                htmlFor="boost"
                className="text-base text-white cursor-pointer"
              >
                Volume Boost
              </Label>
              <p className="text-sm text-slate-400">
                Allow volume beyond 100% limit
              </p>
            </div>
            <Switch
              id="boost"
              checked={boostEnabled}
              onCheckedChange={handleBoostToggle}
              className="data-[state=checked]:bg-purple-600"
            />
          </div>

          {boostEnabled && (
            <div className="p-3 rounded-lg bg-purple-900/30 border border-purple-500/30">
              <p className="text-sm text-purple-300">
                ⚠️ Boost mode enabled. Volume can exceed normal limits.
              </p>
            </div>
          )}

          {/* Navigate Button */}
          <Button
            onClick={() => navigate("/visualizer")}
            className="w-full h-12 text-lg font-semibold bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white shadow-lg shadow-purple-500/50 transition-all"
          >
            Launch Visualizer
          </Button>
        </CardContent>
      </Card>
      <AlertDialog></AlertDialog>
    </div>
  );
}
