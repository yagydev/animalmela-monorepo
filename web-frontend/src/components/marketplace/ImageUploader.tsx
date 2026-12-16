'use client';

import { useRef, useState } from 'react';

interface Props {
  images: string[];
  onChange: (urls: string[]) => void;
  maxImages?: number;
}

export function ImageUploader({ images, onChange, maxImages = 5 }: Props) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || uploading) return;
    const batch = Array.from(files).slice(0, maxImages - images.length);
    const uploaded = [...images];
    setError(null);
    setUploading(true);
    try {
      for (const file of batch) {
        const form = new FormData();
        form.append('image', file);
        const token = localStorage.getItem('token');
        const res = await fetch('/api/upload', {
          method: 'POST', body: form, headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const j = await res.json();
        if (!res.ok || !j.success || !j.url) {
          setError(j.error || 'Upload failed');
          break;
        }
        uploaded.push(j.url);
      }
    } catch {
      setError('Upload failed. Please try again.');
    } finally {
      if (uploaded.length > images.length) onChange(uploaded);
      if (inputRef.current) inputRef.current.value = '';
      setUploading(false);
    }
  };

  const remove = (idx: number) => {
    onChange(images.filter((_, i) => i !== idx));
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {images.map((url, i) => (
          <div key={i} className="relative h-24 w-24 rounded-xl overflow-hidden border border-gray-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="h-full w-full object-cover" />
            <button
              type="button"
              disabled={uploading} onClick={() => remove(i)}
              className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white text-xs hover:bg-black/80"
              aria-label="Remove image"
            >
              ✕
            </button>
          </div>
        ))}

        {images.length < maxImages && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 text-gray-500 hover:border-green-400 hover:text-green-700 disabled:opacity-50 transition"
          >
            {uploading ? (
              <span className="text-xs">Uploading…</span>
            ) : (
              <>
                <span className="text-2xl">📷</span>
                <span className="text-xs">Add photo</span>
              </>
            )}
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      <p className="mt-1 text-xs text-gray-400">
        {images.length}/{maxImages} photos · JPEG, PNG or WebP · max 5 MB each
      </p>
    </div>
  );
}
