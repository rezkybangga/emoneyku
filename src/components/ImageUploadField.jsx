'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Loader2, Trash2, X } from 'lucide-react';
import { captureVideoFrameAsReceipt, compressReceiptImage } from '@/lib/image';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

export function ImageUploadField({
  label = 'Foto (Opsional)',
  helperText = 'JPG, PNG, WEBP • Dikompresi otomatis sebelum diunggah',
  value = null,
  loading = false,
  onChange,
  onError,
}) {
  const galleryInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [sizeKB, setSizeKB] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onError?.('');

    try {
      const result = await compressReceiptImage(file);
      if (result) {
        setSizeKB(result.sizeKB);
        onChange?.(result.dataUrl);
      }
    } catch (err) {
      onError?.(err.message || 'Gagal memproses gambar.');
    } finally {
      e.target.value = '';
    }
  };

  const handleOpenCamera = async () => {
    onError?.('');
    const isMobile =
      typeof navigator !== 'undefined' &&
      /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    if (isMobile || !navigator?.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch {
      cameraInputRef.current?.click();
    }
  };

  const handleSnapWebcam = () => {
    try {
      const result = captureVideoFrameAsReceipt(videoRef.current);
      setSizeKB(result.sizeKB);
      onChange?.(result.dataUrl);
      stopCameraStream();
    } catch (err) {
      onError?.(err.message || 'Gagal mengambil foto dari kamera.');
    }
  };

  const handleRemove = () => {
    setSizeKB(null);
    onChange?.(null);
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>

      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleFileSelect}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileSelect}
      />

      {loading ? (
        <div className="flex h-28 items-center justify-center rounded-xl border border-dashed bg-muted/40">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
        </div>
      ) : cameraOpen ? (
        <div className="space-y-2 rounded-xl border bg-slate-950 p-3">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="max-h-56 w-full rounded-lg object-contain bg-black"
          />
          <div className="flex items-center justify-end gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={stopCameraStream}>
              <X className="h-3.5 w-3.5" />
              <span>Batal</span>
            </Button>
            <Button type="button" size="sm" onClick={handleSnapWebcam}>
              <Camera className="h-3.5 w-3.5" />
              <span>Ambil Foto</span>
            </Button>
          </div>
        </div>
      ) : value ? (
        <div className="rounded-xl border bg-muted/30 p-3 space-y-2.5">
          <div className="relative flex justify-center overflow-hidden rounded-lg bg-background/60 border p-1.5">
            <img
              src={value}
              alt={label}
              className="max-h-72 w-full object-contain rounded"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              {sizeKB ? `Siap diunggah (${sizeKB} KB)` : 'Foto terlampir'}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={() => galleryInputRef.current?.click()}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Ganti</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400"
                onClick={handleRemove}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus</span>
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed bg-muted/20 p-3.5 space-y-2.5 text-center">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 gap-1.5 text-xs"
              onClick={() => galleryInputRef.current?.click()}
            >
              <ImageIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Pilih dari Galeri</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 gap-1.5 text-xs"
              onClick={handleOpenCamera}
            >
              <Camera className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <span>Foto Langsung</span>
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">{helperText}</p>
        </div>
      )}
    </div>
  );
}
