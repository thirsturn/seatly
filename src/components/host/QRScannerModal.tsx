"use client";

import { useState, useRef, useEffect, useCallback, useTransition } from "react";
import { verifyAndCheckInToken, CheckInResult } from "@/app/actions/qr-check-in";
import { useToast } from "@/components/ui/ToastProvider";
import { 
  Camera, 
  Keyboard, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  Utensils, 
  ArrowRight
} from "lucide-react";

interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCheckInSuccess: (checkedIn: NonNullable<CheckInResult["reservation"]>) => void;
}

export default function QRScannerModal({
  isOpen,
  onClose,
  onCheckInSuccess,
}: QRScannerModalProps) {
  const [mode, setMode] = useState<"camera" | "manual">("camera");
  const toast = useToast();
  const [tokenInput, setTokenInput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<CheckInResult["reservation"] | null>(null);
  const [isPending, startTransition] = useTransition();

  // Camera video ref
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  // Token verification trigger
  const handleVerify = useCallback((token: string) => {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await verifyAndCheckInToken(token);
      if (res.success && res.reservation) {
        toast.success(`Guest ${res.reservation.guestName} seated at ${res.reservation.tableLabel}`, "Check-in Successful 🎉");
        setSuccessData(res.reservation);
        onCheckInSuccess(res.reservation);
      } else {
        toast.error(res.error || "Verification failed.", "Check-in Failed");
        setErrorMsg(res.error || "Verification failed.");
      }
    });
  }, [onCheckInSuccess, toast]);

  // 1. Initialize Camera when in "camera" mode
  useEffect(() => {
    let stream: MediaStream | null = null;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const startCamera = async () => {
      if (!isOpen || mode !== "camera") return;
      try {
        setErrorMsg(null);
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          setCameraActive(true);

          // Native browser BarcodeDetector API if supported
          if ("BarcodeDetector" in window) {
            // @ts-expect-error BarcodeDetector is experimental in standard TS lib
            const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
            intervalId = setInterval(async () => {
              if (videoRef.current && videoRef.current.readyState === 4) {
                try {
                  const codes = await detector.detect(videoRef.current);
                  if (codes.length > 0 && codes[0].rawValue) {
                    if (intervalId) clearInterval(intervalId);
                    handleVerify(codes[0].rawValue);
                  }
                } catch {
                  // Frame detection skip
                }
              }
            }, 500);
          }
        }
      } catch (err) {
        console.warn("Camera access skipped or denied:", err);
        setCameraActive(false);
        // Automatically switch to manual input if camera is not available
        setMode("manual");
      }
    };

    startCamera();

    return () => {
      if (intervalId) clearInterval(intervalId);
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      setCameraActive(false);
    };
  }, [isOpen, mode, handleVerify]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    handleVerify(tokenInput.trim());
  };

  const handleReset = () => {
    setSuccessData(null);
    setTokenInput("");
    setErrorMsg(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-md rounded-3xl bg-neutral-950 border border-neutral-800 shadow-2xl overflow-hidden">
        
        {/* Modal Header */}
        <div className="p-5 border-b border-neutral-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-tangerine-500/10 text-tangerine-400 flex items-center justify-center border border-tangerine-500/20">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">Diner QR Check-In</h3>
              <p className="text-[11px] text-neutral-400">Scan digital pass or enter token</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 space-y-5">
          
          {/* Success State */}
          {successData ? (
            <div className="text-center space-y-5 py-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10 animate-bounce">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  Guest Checked In Successfully!
                </span>
                <h4 className="text-2xl font-black text-white">
                  {successData.guestName}
                </h4>
                <p className="text-xs text-neutral-400">
                  Party of {successData.guestCount} diners
                </p>
              </div>

              {/* Table Allocation Box */}
              <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-left space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-400 flex items-center gap-1.5">
                    <Utensils className="w-3.5 h-3.5 text-blue-400" /> Assigned Table:
                  </span>
                  <span className="font-black text-blue-300 text-sm">
                    {successData.tableLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-400">Seating Zone:</span>
                  <span className="font-semibold text-white">
                    {successData.zoneName}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-300 text-xs font-bold hover:bg-neutral-800"
                >
                  Scan Another
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-extrabold shadow-md shadow-emerald-500/20"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Mode Toggle Tabs */}
              <div className="grid grid-cols-2 p-1 rounded-2xl bg-neutral-900 border border-neutral-800">
                <button
                  type="button"
                  onClick={() => {
                    setMode("camera");
                    setErrorMsg(null);
                  }}
                  className={`flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold transition-all ${
                    mode === "camera"
                      ? "bg-tangerine-500 text-black shadow-sm"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Camera Viewfinder</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("manual");
                    setErrorMsg(null);
                  }}
                  className={`flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold transition-all ${
                    mode === "manual"
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  <span>Manual Token</span>
                </button>
              </div>

              {/* Error Message */}
              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Tab 1: Camera Scanner Viewfinder */}
              {mode === "camera" && (
                <div className="space-y-3">
                  <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-black border border-neutral-800 flex items-center justify-center">
                    <video
                      ref={videoRef}
                      className="absolute inset-0 w-full h-full object-cover"
                      playsInline
                      muted
                    />

                    {/* Viewfinder Overlay Frame */}
                    <div className="relative z-10 w-56 h-56 rounded-2xl border-2 border-tangerine-500/70 shadow-2xl flex items-center justify-center">
                      {/* Animated Scan Beam */}
                      <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-tangerine-400 to-transparent animate-pulse" />
                      <div className="text-[11px] font-bold text-white/80 bg-black/60 px-3 py-1 rounded-full backdrop-blur-md">
                        Align QR Pass Inside
                      </div>
                    </div>

                    {!cameraActive && (
                      <div className="absolute inset-0 bg-neutral-950 flex flex-col items-center justify-center p-6 text-center space-y-2 z-20">
                        <Camera className="w-8 h-8 text-neutral-600" />
                        <p className="text-xs text-neutral-400">
                          Starting camera stream or permission prompt...
                        </p>
                        <button
                          type="button"
                          onClick={() => setMode("manual")}
                          className="text-xs font-bold text-tangerine-400 hover:underline pt-2"
                        >
                          Switch to manual token input &rarr;
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] text-center text-neutral-500">
                    Hold the diner&apos;s phone up to the camera to scan automatically.
                  </p>
                </div>
              )}

              {/* Tab 2: Manual Token Input */}
              {mode === "manual" && (
                <form onSubmit={handleManualSubmit} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-neutral-300 block mb-1.5">
                      Enter Dynamic QR Token
                    </label>
                    <input
                      type="text"
                      required
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                      placeholder="e.g. SEAT-XXXXXX"
                      className="w-full px-4 py-3 rounded-2xl bg-neutral-900 border border-neutral-800 text-white font-mono text-base tracking-widest uppercase focus:outline-none focus:border-blue-500 placeholder-neutral-600"
                    />
                    <span className="text-[11px] text-neutral-500 mt-1 block">
                      Found printed directly beneath the QR code on the guest&apos;s pass.
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={isPending || !tokenInput.trim()}
                    className="w-full py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 transition-all disabled:opacity-50"
                  >
                    {isPending ? (
                      <span>Verifying Pass...</span>
                    ) : (
                      <>
                        <span>Verify & Seat Guest</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              )}
            </>
          )}

        </div>
      </div>
    </div>
  );
}