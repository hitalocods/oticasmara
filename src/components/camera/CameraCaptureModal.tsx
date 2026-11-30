"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  RefreshCw,
  SwitchCamera,
  Upload,
  AlertCircle,
} from "lucide-react";
import { Button, Modal } from "@/components/ui/Primitives";

export function CameraCaptureModal({
  open,
  onClose,
  onCapture,
}: {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment"
  );
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: "environment" | "user") => {
      stopStream();
      setStarting(true);
      setCameraError(null);

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraError(
          "Seu navegador ou contexto atual não permite abrir a câmera diretamente. Utilize o botão abaixo para tirar foto pelo dispositivo ou escolher um arquivo."
        );
        setStarting(false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
      } catch {
        setCameraError(
          "Não foi possível acessar a câmera (permissão negada ou câmera ocupada). Você ainda pode enviar pela câmera nativa ou galeria abaixo."
        );
      } finally {
        setStarting(false);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (!open) {
      stopStream();
      if (capturedUrl) {
        URL.revokeObjectURL(capturedUrl);
        setCapturedUrl(null);
      }
      setCapturedBlob(null);
      setCameraError(null);
      return;
    }

    if (!capturedUrl) {
      startCamera(facingMode);
    }

    return () => {
      stopStream();
    };
  }, [open, facingMode, capturedUrl, startCamera, stopStream]);

  function handleTakePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stopStream();
        const url = URL.createObjectURL(blob);
        setCapturedBlob(blob);
        setCapturedUrl(url);
      },
      "image/jpeg",
      0.9
    );
  }

  function handleRetake() {
    if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    setCapturedUrl(null);
    setCapturedBlob(null);
  }

  function handleConfirm() {
    if (!capturedBlob) return;
    const file = new File([capturedBlob], `receita-${Date.now()}.jpg`, {
      type: "image/jpeg",
    });
    stopStream();
    onCapture(file);
    onClose();
  }

  function handleFallbackFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    stopStream();
    onCapture(f);
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        stopStream();
        onClose();
      }}
      title="Fotografar Receita"
      subtitle="Posicione a receita bem iluminada dentro do quadro e toque em Capturar."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {cameraError ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3">
            <div className="flex items-start gap-2.5 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="leading-relaxed">{cameraError}</p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-marra-wine-dark px-4 py-2.5 text-xs font-medium text-white hover:bg-marra-wine">
              <Upload className="h-4 w-4" />
              <span>Abrir câmera do aparelho / Galeria</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFallbackFile}
                className="hidden"
              />
            </label>
          </div>
        ) : capturedUrl ? (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-marra-border bg-black/95 text-center">
              <img
                src={capturedUrl}
                alt="Prévia da receita capturada"
                className="mx-auto max-h-[60vh] object-contain"
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={handleRetake}>
                <RefreshCw className="h-4 w-4" />
                Tirar novamente
              </Button>
              <Button onClick={handleConfirm}>
                <Check className="h-4 w-4" />
                Usar esta foto
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-2xl border border-marra-border bg-marra-text/95">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="mx-auto max-h-[58vh] w-full object-contain"
              />
              {starting && (
                <div className="absolute inset-0 flex items-center justify-center bg-marra-text/60 text-xs font-medium text-white">
                  Abrindo câmera...
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="secondary"
                onClick={() =>
                  setFacingMode((m) =>
                    m === "environment" ? "user" : "environment"
                  )
                }
                disabled={starting}
              >
                <SwitchCamera className="h-4 w-4" />
                Alternar câmera
              </Button>

              <Button onClick={handleTakePhoto} disabled={starting}>
                <Camera className="h-4 w-4" />
                Capturar foto
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
