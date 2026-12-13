'use client';

// Voice Cloning — honest rebuild (studio sweep 2026-12-11). The previous
// page claimed to clone voices: in truth a "clone" was a pitch/rate
// preset for the browser's built-in speech, seeded with a sample profile,
// and its "synthesized export" downloaded your raw recording under a
// false name. There is no cloning backend yet, so this page says so —
// and keeps the parts that were real: recording or uploading a voice
// sample, playing it back, and downloading the original file.

import React, { useEffect, useRef, useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Mic, Square, Upload, Download, AlertCircle, Info } from 'lucide-react';

export default function VoiceCloningPage() {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [sampleUrl, setSampleUrl] = useState<string | null>(null);
  const [sampleName, setSampleName] = useState<string | null>(null);
  const [sampleExt, setSampleExt] = useState('webm');
  const [error, setError] = useState<string | null>(null);
  const [consentName, setConsentName] = useState('');
  const [consentOwn, setConsentOwn] = useState(false);
  const [consentUse, setConsentUse] = useState(false);
  const [consentSavedAt, setConsentSavedAt] = useState<string | null>(null);
  const consentReady = consentName.trim().length >= 2 && consentOwn && consentUse;

  useEffect(() => {
    try {
      const raw = localStorage.getItem('zreela-voice-clone-consent');
      if (raw) {
        const saved = JSON.parse(raw);
        setConsentName(saved.name || '');
        setConsentOwn(!!saved.ownVoice);
        setConsentUse(!!saved.agreedUse);
        setConsentSavedAt(saved.at || null);
      }
    } catch { /* consent record is best-effort local state */ }
  }, []);

  const saveConsent = () => {
    const at = new Date().toISOString();
    localStorage.setItem('zreela-voice-clone-consent', JSON.stringify({
      name: consentName.trim(), ownVoice: consentOwn, agreedUse: consentUse, at,
      statement: 'This is my own voice, or I have the speaker written permission. I will not clone another person voice to impersonate or deceive.',
    }));
    setConsentSavedAt(at);
  };

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const setSample = (blob: Blob, name: string, ext: string) => {
    setSampleUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(blob);
    });
    setSampleName(name);
    setSampleExt(ext);
  };

  const startRecording = async () => {
    setError(null);
    if (!consentReady) {
      setError('Complete the consent declaration first: your name, own voice or written permission, and agreement not to impersonate anyone.');
      return;
    }
    saveConsent();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Microphone recording is not supported in this browser. Try Chrome or Edge, or upload a sample instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const type = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
        setSample(blob, 'My voice sample', ext);
        stream.getTracks().forEach((t) => t.stop());
      };
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    } catch {
      setError('Microphone access was denied. Allow microphone permission, or upload a sample instead.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!consentReady) {
      setError('Complete the consent declaration first: your name, own voice or written permission, and agreement not to impersonate anyone.');
      e.target.value = '';
      return;
    }
    saveConsent();
    const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : 'audio';
    setSample(file, file.name, ext);
  };

  const handleDownload = () => {
    if (!sampleUrl) return;
    const link = document.createElement('a');
    link.href = sampleUrl;
    link.download = `zreela-voice-sample.${sampleExt}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-8 font-sans text-xs">
      <PageHeader
        title="Voice Cloning"
        description="Record or upload a sample of your voice. Consent first, then record or upload your sample. True cloning switches on when the provider is connected."
      />
      <div className="p-4 bg-surface border border-border-custom rounded-card flex items-start gap-3 text-text-muted leading-relaxed">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-accent" />
        <p>
          <span className="text-text-primary font-semibold">Coming soon:</span> cloning your voice so
          Zreela can narrate new scripts in it. Until that ships, you can record or upload a clean
          sample here, listen back, and download the original file. Samples stay on this device —
          nothing is uploaded or saved to your account. Story films are voiced today by Zreela&apos;s
          server voices during rendering.
        </p>
      </div>
      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-card flex items-start gap-3 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}
      <div className="bg-surface border border-border-custom p-6 rounded-card space-y-5 max-w-2xl">
        <div className="flex items-center gap-2 pb-3 border-b border-border-custom">
          <Mic className="w-4 h-4 text-accent" />
          <h3 className="font-display font-bold text-xs uppercase tracking-wider text-text-primary font-mono">Voice Sample</h3>
        </div>
        <p className="text-text-muted leading-relaxed">
          Read a few sentences aloud in a quiet room, 10–30 seconds is plenty. A clean sample now
          means a better clone when the feature lands.
        </p>
        <div className="space-y-3 p-4 border border-border-custom rounded-card">
          <p className="font-semibold text-text-primary">Consent declaration, required before any sample</p>
          <input value={consentName} onChange={(e) => setConsentName(e.target.value)}
            placeholder="Your full name"
            className="w-full px-3 py-2 bg-background border border-border-custom text-text-primary rounded-sm focus:outline-none focus:border-accent" />
          <label className="flex items-start gap-2 text-text-muted leading-relaxed cursor-pointer">
            <input type="checkbox" checked={consentOwn} onChange={(e) => setConsentOwn(e.target.checked)} className="mt-0.5 accent-accent" />
            <span>This is my own voice, or I hold the speaker&apos;s written permission to clone it.</span>
          </label>
          <label className="flex items-start gap-2 text-text-muted leading-relaxed cursor-pointer">
            <input type="checkbox" checked={consentUse} onChange={(e) => setConsentUse(e.target.checked)} className="mt-0.5 accent-accent" />
            <span>I will not use a cloned voice to impersonate, deceive, or defraud anyone, and I accept removal if I do.</span>
          </label>
          {consentSavedAt && consentReady && (
            <p className="text-[10px] font-mono text-text-muted">Consent recorded on this device {new Date(consentSavedAt).toLocaleString()}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {isRecording ? (
            <button onClick={stopRecording}
              className="py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-sm flex items-center gap-2 cursor-pointer transition-colors">
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop ({recordingSeconds}s)</span>
            </button>
          ) : (
            <button onClick={startRecording}
              className="py-2.5 px-4 bg-accent hover:bg-accent-hover text-white font-semibold rounded-sm flex items-center gap-2 cursor-pointer transition-colors">
              <Mic className="w-3.5 h-3.5" /><span>Record Sample</span>
            </button>
          )}
          <button onClick={() => fileInputRef.current?.click()}
            className="py-2.5 px-4 border border-border-custom hover:border-accent text-text-primary font-semibold rounded-sm flex items-center gap-2 cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5" /><span>Upload Sample</span>
          </button>
          <input ref={fileInputRef} type="file" accept="audio/*" className="hidden" onChange={handleUpload} />
        </div>
        {sampleUrl && (
          <div className="space-y-3 pt-2 border-t border-border-custom/60">
            <p className="text-text-muted font-mono text-[10px] uppercase">{sampleName}</p>
            <audio controls src={sampleUrl} className="w-full" />
            <button onClick={handleDownload}
              className="py-2 px-3 border border-border-custom hover:border-accent text-text-primary text-[10px] font-mono font-bold uppercase rounded-sm flex items-center gap-1.5 cursor-pointer transition-all">
              <Download className="w-3.5 h-3.5" />
              <span>Download Original (.{sampleExt})</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
