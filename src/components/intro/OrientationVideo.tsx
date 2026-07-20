"use client";

import { Trash2, Upload, Video } from "lucide-react";
import { useEffect, useState } from "react";
import { deleteMediaFile, hasMediaFile, mediaFileUrl, saveMediaFile } from "@/lib/mediaStore";
import { useAuth } from "@/providers/AuthProvider";

const MEDIA_KEY = "orientation-video";

export function OrientationVideo() {
  const { profile } = useAuth();
  const [videoUrl, setVideoUrl] = useState<string>();
  const [message, setMessage] = useState("");

  useEffect(() => {
    hasMediaFile(MEDIA_KEY).then((exists) => {
      if (exists) setVideoUrl(`${mediaFileUrl(MEDIA_KEY)}?v=${Date.now()}`);
    });
  }, []);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-[16px] font-bold"><Video size={17} /> 훈련요소</h3>
          <p className="mt-1 text-[12px] text-slate-500">훈련 오리엔테이션 동영상</p>
        </div>
        {profile?.role === "admin" ? (
          <div className="flex items-center gap-2">
            {videoUrl ? (
              <button type="button" title="동영상 삭제" onClick={async () => {
                try {
                  await deleteMediaFile(MEDIA_KEY);
                  setVideoUrl(undefined);
                  setMessage("동영상을 삭제했습니다.");
                } catch (error) {
                  setMessage(error instanceof Error ? error.message : "동영상을 삭제하지 못했습니다.");
                }
              }} className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-3 py-2 text-[12px] font-bold text-red-600">
                <Trash2 size={14} /> 삭제
              </button>
            ) : null}
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-[12px] font-bold text-slate-700">
              <Upload size={14} /> 동영상 업로드
              <input className="sr-only" type="file" accept="video/*" onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                try {
                  setVideoUrl(await saveMediaFile(MEDIA_KEY, file));
                  setMessage("동영상을 서버에 저장했습니다.");
                } catch (error) {
                  setMessage(error instanceof Error ? error.message : "동영상을 저장하지 못했습니다.");
                } finally {
                  event.target.value = "";
                }
              }} />
            </label>
          </div>
        ) : null}
      </div>
      {message ? <p className="mt-2 text-[11px] text-slate-600">{message}</p> : null}
      <div className="mt-3 aspect-video overflow-hidden rounded-md border border-slate-200 bg-slate-950">
        {videoUrl ? (
          <video className="h-full w-full object-contain" src={videoUrl} controls playsInline />
        ) : (
          <div className="flex h-full items-center justify-center px-6 text-center text-[13px] leading-6 text-slate-300">
            관리자가 오리엔테이션 동영상을 업로드하면 모든 접속자가 이 화면에서 재생할 수 있습니다.
          </div>
        )}
      </div>
    </div>
  );
}
