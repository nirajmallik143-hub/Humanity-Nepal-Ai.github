import React, { useState, useRef } from 'react';
import { compressImageFile, safeFetchJson } from '../lib/safeFetchJson';

interface CreativeMediaStudioProps {
  language: string;
  onSendTranscriptToCoach: (text: string) => void;
}

export const CreativeMediaStudio: React.FC<CreativeMediaStudioProps> = ({
  language,
  onSendTranscriptToCoach,
}) => {
  // 1. Audio Transcription State (gemini-3.5-transcribe)
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [transcriptText, setTranscriptText] = useState('');
  const [transcribeError, setTranscribeError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);

  // 2. Image Generation & Editing State (gemini-nano-banana-2.1)
  const [imgPrompt, setImgPrompt] = useState(
    'Scientific diagram of quantum wave-particle interference double slit experiment, crisp vector textbook illustration'
  );
  const [imgAspectRatio, setImgAspectRatio] = useState<'1:1' | '16:9' | '4:3' | '3:4'>('16:9');
  const [imgSize, setImgSize] = useState<'1K' | '2K'>('1K');
  const [refImage, setRefImage] = useState<{ data: string; mimeType: string; name: string } | null>(null);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [imageCaption, setImageCaption] = useState<string | null>(null);
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);

  // 3. Music Studio State (lyria-3-clip-preview / lyria-3-pro-preview)
  const [musicPrompt, setMusicPrompt] = useState(
    'Calm ambient acoustic and synth focus track for studying physics, 85 BPM, warm Rhodes chords'
  );
  const [musicMode, setMusicMode] = useState<'clip' | 'pro'>('clip');
  const [musicDataUrl, setMusicDataUrl] = useState<string | null>(null);
  const [musicLyrics, setMusicLyrics] = useState<string | null>(null);
  const [musicLoading, setMusicLoading] = useState(false);
  const [musicError, setMusicError] = useState<string | null>(null);

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

  const handleToggleRecording = async () => {
    setTranscribeError(null);
    if (!recording) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          const audioBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          setTranscribing(true);
          try {
            const base64Data = await blobToBase64(audioBlob);
            const data = await safeFetchJson<{ text?: string }>('/api/gemini/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64: base64Data,
                mimeType: recorder.mimeType || 'audio/webm',
                language,
              }),
            });
            setTranscriptText(data.text || '');
          } catch (err: any) {
            setTranscribeError(err?.message || 'Unable to transcribe audio right now.');
          } finally {
            setTranscribing(false);
          }
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
        setRecording(true);
      } catch {
        setTranscribeError('Microphone permission denied or unavailable in this browser.');
      }
    } else {
      mediaRecorderRef.current?.stop();
      setRecording(false);
    }
  };

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setTranscribeError(null);
    setTranscribing(true);
    try {
      const base64Data = await blobToBase64(file);
      const data = await safeFetchJson<{ text?: string }>('/api/gemini/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64Data,
          mimeType: file.type || 'audio/mp3',
          language,
        }),
      });
      setTranscriptText(data.text || '');
    } catch (err: any) {
      setTranscribeError(err?.message || 'Unable to transcribe that audio file right now.');
    } finally {
      setTranscribing(false);
      e.target.value = '';
    }
  };

  const handleRefImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 1280, 0.82);
      setRefImage({
        data: compressed.dataUrl,
        mimeType: compressed.mimeType,
        name: file.name,
      });
    } catch {
      setImgError('Could not load that reference photo. Please try another image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleGenerateImage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!imgPrompt.trim()) return;
    setImgLoading(true);
    setImgError(null);
    try {
      const data = await safeFetchJson<{ imageUrl: string; caption?: string }>('/api/gemini/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        timeoutMs: 75000,
        body: JSON.stringify({
          prompt: imgPrompt.trim(),
          imageBase64: refImage?.data,
          mimeType: refImage?.mimeType,
          aspectRatio: imgAspectRatio,
          imageSize: imgSize,
        }),
      });
      setGeneratedImage(data.imageUrl);
      setImageCaption(data.caption || null);
    } catch (err: any) {
      setImgError(err?.message || 'Unable to create that illustration right now.');
    } finally {
      setImgLoading(false);
    }
  };

  const handleGenerateMusic = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!musicPrompt.trim()) return;
    setMusicLoading(true);
    setMusicError(null);
    try {
      const data = await safeFetchJson<{ audioDataUrl: string; lyrics?: string }>('/api/gemini/music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        timeoutMs: 90000,
        body: JSON.stringify({
          prompt: musicPrompt.trim(),
          mode: musicMode,
          imageBase64: generatedImage || refImage?.data,
          mimeType: refImage?.mimeType || 'image/png',
        }),
      });
      setMusicDataUrl(data.audioDataUrl);
      setMusicLyrics(data.lyrics || null);
    } catch (err: any) {
      setMusicError(err?.message || 'Unable to generate your focus track right now.');
    } finally {
      setMusicLoading(false);
    }
  };

  return (
    <section className="mt-4 space-y-5">
      {/* 1. Microphone & Audio Transcription */}
      <div className="glass-card rounded-3xl p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <p className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider">
              Voice-to-Notes • Gemini 3.5 Transcribe
            </p>
            <h2 className="text-lg md:text-xl font-extrabold text-white mt-0.5">
              Lecture &amp; Voice Memo Transcriber
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleToggleRecording}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                recording
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
              }`}
            >
              <i className={`fa-solid ${recording ? 'fa-stop' : 'fa-microphone'}`} />
              <span>{recording ? 'Stop & Transcribe' : 'Record Mic Audio'}</span>
            </button>

            <label className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 cursor-pointer border border-slate-700">
              <i className="fa-solid fa-upload" />
              <span>Upload Audio</span>
              <input type="file" accept="audio/*" className="hidden" onChange={handleAudioFileUpload} />
            </label>
          </div>
        </div>

        {transcribing && (
          <p className="text-xs text-cyan-300 font-mono">Transcribing audio with Gemini 3.5 Transcribe...</p>
        )}
        {transcribeError && (
          <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
            {transcribeError}
          </div>
        )}

        <textarea
          rows={3}
          value={transcriptText}
          onChange={(e) => setTranscriptText(e.target.value)}
          placeholder="Recorded or uploaded speech transcript appears here..."
          className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-xs sm:text-sm text-slate-100 focus:border-cyan-400 outline-none"
        />

        {transcriptText.trim() && (
          <div className="flex justify-end">
            <button
              onClick={() => onSendTranscriptToCoach(transcriptText.trim())}
              className="min-h-[42px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
            >
              Ask AI Coach About This Transcript
            </button>
          </div>
        )}
      </div>

      {/* 2. Image Creation & Editing + Lyria Music Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Nano Banana 2.1 Image Studio */}
        <form onSubmit={handleGenerateImage} className="glass-card rounded-3xl p-5 md:p-6 space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <p className="text-[11px] font-bold text-indigo-400 uppercase tracking-wider">
              Visual Study Studio • Nano Banana 2.1
            </p>
            <h3 className="text-lg font-extrabold text-white mt-0.5">
              Create &amp; Edit Study Diagrams
            </h3>
          </div>

          <textarea
            rows={3}
            value={imgPrompt}
            onChange={(e) => setImgPrompt(e.target.value)}
            placeholder="Describe a physics diagram, biological illustration, or edit instruction..."
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:border-indigo-400 outline-none"
          />

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            <select
              value={imgAspectRatio}
              onChange={(e) => setImgAspectRatio(e.target.value as any)}
              className="min-h-[42px] bg-slate-950 border border-slate-800 rounded-xl px-3 text-slate-200"
            >
              <option value="16:9">16:9 Wide</option>
              <option value="1:1">1:1 Square</option>
              <option value="4:3">4:3 Slide</option>
              <option value="3:4">3:4 Portrait</option>
            </select>

            <select
              value={imgSize}
              onChange={(e) => setImgSize(e.target.value as any)}
              className="min-h-[42px] bg-slate-950 border border-slate-800 rounded-xl px-3 text-slate-200"
            >
              <option value="1K">1K Resolution</option>
              <option value="2K">2K Resolution</option>
            </select>

            <label className="min-h-[42px] px-3 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer hover:text-white col-span-2 sm:col-span-1">
              <i className="fa-solid fa-image" />
              <span className="truncate">{refImage ? refImage.name : 'Optional Edit Src'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleRefImageUpload} />
            </label>
          </div>

          <button
            type="submit"
            disabled={imgLoading}
            className="w-full min-h-[46px] rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-60 text-white font-bold text-xs transition"
          >
            {imgLoading ? 'Generating Image...' : refImage ? 'Edit Image' : 'Generate Illustration'}
          </button>

          {imgError && (
            <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs text-amber-100 flex items-center justify-between gap-2">
              <span>{imgError}</span>
              <button
                type="button"
                onClick={() => handleGenerateImage()}
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold whitespace-nowrap"
              >
                Retry
              </button>
            </div>
          )}

          {generatedImage && (
            <div className="space-y-2 pt-2">
              <img
                src={generatedImage}
                alt="Generated study diagram"
                className="w-full rounded-2xl border border-slate-800 object-contain max-h-72 bg-slate-950"
              />
              {imageCaption && <p className="text-xs text-slate-300">{imageCaption}</p>}
            </div>
          )}
        </form>

        {/* Lyria Focus Music Studio */}
        <form onSubmit={handleGenerateMusic} className="glass-card rounded-3xl p-5 md:p-6 space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <p className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
              Audio Soundscapes • Lyria 3
            </p>
            <h3 className="text-lg font-extrabold text-white mt-0.5">
              Study Focus Music Generator
            </h3>
          </div>

          <textarea
            rows={3}
            value={musicPrompt}
            onChange={(e) => setMusicPrompt(e.target.value)}
            placeholder="Describe mood, tempo, instruments, or mnemonic lyrics..."
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:border-emerald-400 outline-none"
          />

          <div className="flex gap-2 text-xs">
            <button
              type="button"
              onClick={() => setMusicMode('clip')}
              className={`flex-1 min-h-[42px] rounded-xl border font-semibold transition ${
                musicMode === 'clip'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              30s Clip (lyria-3-clip)
            </button>
            <button
              type="button"
              onClick={() => setMusicMode('pro')}
              className={`flex-1 min-h-[42px] rounded-xl border font-semibold transition ${
                musicMode === 'pro'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              Full Track (lyria-3-pro)
            </button>
          </div>

          <button
            type="submit"
            disabled={musicLoading}
            className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-extrabold text-xs transition"
          >
            {musicLoading ? 'Composing Audio Track...' : 'Generate Study Track'}
          </button>

          {musicError && (
            <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs text-amber-100 flex items-center justify-between gap-2">
              <span>{musicError}</span>
              <button
                type="button"
                onClick={() => handleGenerateMusic()}
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold whitespace-nowrap"
              >
                Retry
              </button>
            </div>
          )}

          {musicDataUrl && (
            <div className="space-y-3 pt-2 bg-slate-950/80 p-4 rounded-2xl border border-slate-800">
              <audio controls src={musicDataUrl} className="w-full" />
              {musicLyrics && (
                <p className="text-xs text-slate-300 whitespace-pre-line">{musicLyrics}</p>
              )}
            </div>
          )}
        </form>
      </div>
    </section>
  );
};
