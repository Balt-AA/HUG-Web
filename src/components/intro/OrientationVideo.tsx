"use client";

import { Upload, Video } from "lucide-react";
import { useEffect, useState } from "react";

export function OrientationVideo() {
  const [videoUrl, setVideoUrl] = useState<string>();

  useEffect(() => () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-[16px] font-bold"><Video size={17} /> 훈련요소</h3>
          <p className="mt-1 text-[12px] text-slate-500">훈련 오리엔테이션 동영상</p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-[12px] font-bold text-slate-700">
          <Upload size={14} /> 동영상 업로드
          <input
            className="sr-only"
            type="file"
            accept="video/*"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (videoUrl) URL.revokeObjectURL(videoUrl);
              setVideoUrl(URL.createObjectURL(file));
            }}
          />
        </label>
      </div>
      <div className="mt-3 aspect-video overflow-hidden rounded-md border border-slate-200 bg-slate-950">
        {videoUrl ? (
          <video className="h-full w-full object-contain" src={videoUrl} controls playsInline />
        ) : (
          <div className="flex h-full items-center justify-center px-6 text-center text-[13px] leading-6 text-slate-300">
            오리엔테이션 동영상을 업로드하면 이 화면에서 바로 재생할 수 있습니다.
          </div>
        )}
      </div>
    </div>
  );
}
