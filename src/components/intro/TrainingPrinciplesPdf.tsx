"use client";

import { ExternalLink, FileText, Trash2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { deleteMediaFile, hasMediaFile, mediaFileUrl, saveMediaFile } from "@/lib/mediaStore";
import { useAuth } from "@/providers/AuthProvider";

const MEDIA_KEY = "training-principles-pdf";

export function TrainingPrinciplesPdf() {
  const { profile } = useAuth();
  const [pdfUrl, setPdfUrl] = useState<string>();
  const [message, setMessage] = useState("");

  useEffect(() => {
    hasMediaFile(MEDIA_KEY).then((exists) => {
      if (exists) setPdfUrl(`${mediaFileUrl(MEDIA_KEY)}?v=${Date.now()}`);
    });
  }, []);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-[16px] font-bold"><FileText size={17} /> 훈련원칙</h3>
          <p className="mt-1 text-[12px] text-slate-500">훈련원칙 PDF 문서</p>
        </div>
        <div className="flex items-center gap-2">
          {pdfUrl ? <a href={pdfUrl} target="_blank" rel="noreferrer" title="새 창에서 크게 보기" className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-[12px] font-bold text-slate-700"><ExternalLink size={14} /> 크게 보기</a> : null}
          {profile?.role === "admin" ? (
            <>
              {pdfUrl ? <button type="button" title="PDF 삭제" onClick={async () => {
                try {
                  await deleteMediaFile(MEDIA_KEY);
                  setPdfUrl(undefined);
                  setMessage("PDF를 삭제했습니다.");
                } catch (error) {
                  setMessage(error instanceof Error ? error.message : "PDF를 삭제하지 못했습니다.");
                }
              }} className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-3 py-2 text-[12px] font-bold text-red-600"><Trash2 size={14} /> 삭제</button> : null}
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-[12px] font-bold text-slate-700">
                <Upload size={14} /> PDF 업로드
                <input className="sr-only" type="file" accept="application/pdf,.pdf" onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  try {
                    setPdfUrl(await saveMediaFile(MEDIA_KEY, file));
                    setMessage("PDF를 서버에 저장했습니다.");
                  } catch (error) {
                    setMessage(error instanceof Error ? error.message : "PDF를 저장하지 못했습니다.");
                  } finally {
                    event.target.value = "";
                  }
                }} />
              </label>
            </>
          ) : null}
        </div>
      </div>
      {message ? <p className="mt-2 text-[11px] text-slate-600">{message}</p> : null}
      <div className="mt-3 h-[420px] overflow-hidden rounded-md border border-slate-200 bg-slate-100">
        {pdfUrl ? <iframe title="훈련원칙 PDF" src={pdfUrl} className="h-full w-full" /> : (
          <div className="flex h-full items-center justify-center px-6 text-center text-[13px] leading-6 text-slate-500">
            관리자가 훈련원칙 PDF를 업로드하면 모든 접속자가 이 화면에서 열람할 수 있습니다.
          </div>
        )}
      </div>
    </div>
  );
}
