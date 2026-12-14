import { useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { dayString, findTask } from "../practiceData.js";
import api from "../api/client.js";
import { PASSAGES } from "../passages.js";
import { extFromMime, recordingFileName } from "../utils/naming.js";
import ConfidenceNotice from "../components/ConfidenceNotice.jsx";
import ReliabilityNotice from "../components/ReliabilityNotice.jsx";
import MetricsPanel from "../components/MetricsPanel.jsx";
import Insights from "../components/Insights.jsx";
import AudioTimeline from "../components/AudioTimeline.jsx";
import { buildInsights } from "../utils/insights.js";
import { computePeaks } from "../utils/waveform.js";
import { downloadReport } from "../utils/report.js";

// Inference configuration stays internal so users can focus on their recording.
const MODEL = "whisper_ft_head";
const FT_SEED = 0;

export default function Record() {
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [showPassage, setShowPassage] = useState(false);
  const [passageIdx, setPassageIdx] = useState(0);
  const [insights, setInsights] = useState([]);
  const [recordedName, setRecordedName] = useState("");

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const startedAtRef = useRef(null);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const task = findTask(params.get("task"));
  const [taskDone, setTaskDone] = useState(false);
  const [peaks, setPeaks] = useState(null);

  function clearPreviousAudio() {
    setResult(null);
    setError("");
    setRecordingSeconds(0);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
  }

  async function startRecording() {
    clearPreviousAudio();
    setAudioBlob(null);
    setUploadedFile(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Recording isn't available in this browser. Please upload an audio file instead.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      startedAtRef.current = Date.now();
      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        setAudioBlob(blob);
        setRecordedName(recordingFileName(new Date(startedAtRef.current), extFromMime(blob.type)));
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((track) => track.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        setRecordingSeconds(Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)));
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
      timerRef.current = setInterval(() => {
        setRecordingSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }, 500);
    } catch {
      setError("Microphone access was denied or is unavailable. You can upload an audio file instead.");
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current?.state !== "inactive") mediaRecorderRef.current?.stop();
    setRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setUploadedFile(file);
    setAudioBlob(null);
    setAudioUrl(URL.createObjectURL(file));
    setResult(null);
    setError("");
    setRecordingSeconds(0);
  }

  function removeAudio() {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioBlob(null);
    setUploadedFile(null);
    setAudioUrl(null);
    setResult(null);
    setError("");
    setRecordingSeconds(0);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleAnalyze() {
    const file = uploadedFile || audioBlob;
    if (!file) return;
    setLoading(true);
    setError("");
    setPeaks(null);
    try {
      const form = new FormData();
      const filename = uploadedFile ? uploadedFile.name : recordedName || recordingFileName();
      form.append("audio", file, filename);
      form.append("model", MODEL);
      form.append("ftSeed", String(FT_SEED));
      const { data } = await api.post("/analyze", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(data);
      computePeaks(file).then((r) => {
        if (!r) return;
        setPeaks(r.peaks);
        if (data._id) api.patch(`/history/${data._id}`, { waveform: r.peaks }).catch(() => {});
      });
      if (task && !data.stub) {
        api.post("/practice", { day: dayString(), taskId: task.id, source: "recording" }).then(() => setTaskDone(true)).catch(() => {});
      }
      try {
        const { data: all } = await api.get("/history");
        setInsights(buildInsights(data, all));
      } catch {
        setInsights(buildInsights(data, []));
      }
    } catch (err) {
      setError(err.response?.data?.error || "We couldn't analyze this recording. Please try another audio file.");
    } finally {
      setLoading(false);
    }
  }

  const hasAudio = Boolean(audioBlob || uploadedFile);
  const audioName = uploadedFile?.name || (audioBlob ? recordedName : "");

  return (
    <main className="record-page">
      <section className="record-hero">
        <div className="hero-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> YOUR SPEECH, UNDERSTOOD</span>
          <h1>Make space for<br /><span>your voice.</span></h1>
          <p>Record a short sample or upload audio to explore your speech fluency and get supportive, personalized feedback.</p>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="sound-orbit orbit-one" />
          <div className="sound-orbit orbit-two" />
          <div className="sound-core"><span>〰</span></div>
          <div className="sound-bars"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
        </div>
      </section>

      <section className="workspace-card">
        <div className="section-heading">
          <div className="section-icon">♫</div>
          <div>
            <h2>Analyze a recording</h2>
            <p>Choose how you’d like to add your voice sample.</p>
          </div>
        </div>

        {error && <div className="notice notice-error" role="alert"><span>!</span><div>{error}</div></div>}

        {task && (
          <div className="task-card">
            <div className="card-head">
              <div><span className="task-type">{task.type} · {task.target}</span><h3>{task.title}</h3></div>
              <button type="button" className="link-button" onClick={() => setParams({})}>Clear task</button>
            </div>
            {task.scene && <div className="scene" aria-hidden="true">{task.scene}</div>}
            <p><strong>{task.prompt}</strong></p>
            {task.body && <p className="muted">{task.body}</p>}
            {taskDone && <div className="success">Task marked as done. <Link to="/practice">Back to daily practice</Link></div>}
          </div>
        )}

        <div className="passage-box">
          <button type="button" className="link-button" onClick={() => setShowPassage((v) => !v)}>
            {showPassage ? "Hide reading passage" : "Need something to read? Show a practice passage"}
          </button>
          {showPassage && (
            <div className="passage-body">
              <div className="passage-head">
                <strong>{PASSAGES[passageIdx].title}</strong>
                <button type="button" className="link-button" onClick={() => setPassageIdx((i) => (i + 1) % PASSAGES.length)}>Another passage</button>
              </div>
              <p>{PASSAGES[passageIdx].text}</p>
              <small className="muted">Read it aloud at your own pace. Longer recordings (20 to 30 seconds) give a more reliable score than a short sentence.</small>
            </div>
          )}
        </div>

        <div className="capture-options">
          <button type="button" className={`capture-option ${recording ? "capture-recording" : ""}`} onClick={recording ? stopRecording : startRecording} disabled={loading}>
            <span className="capture-icon">{recording ? "■" : "●"}</span>
            <span className="capture-option-copy">
              <strong>{recording ? "Stop recording" : "Record your voice"}</strong>
              <small>{recording ? `Recording · ${recordingSeconds}s` : "Use your microphone"}</small>
            </span>
            {recording && <span className="recording-pulse" />}
          </button>
          <button type="button" className="capture-option" onClick={() => fileInputRef.current?.click()} disabled={loading || recording}>
            <span className="capture-icon upload-icon">↑</span>
            <span className="capture-option-copy">
              <strong>Upload an audio file</strong>
              <small>Choose an audio file from your device</small>
            </span>
          </button>
          <input ref={fileInputRef} type="file" accept="audio/*" onChange={handleFileChange} hidden />
        </div>

        {audioUrl && (
          <div className="audio-preview">
            <div className="audio-file-icon">♫</div>
            <div className="audio-preview-main">
              <div className="audio-file-name" title={audioName}>{audioName}</div>
              <div className="audio-file-meta">Ready to analyze{recordingSeconds ? ` · ${recordingSeconds} sec` : ""}</div>
              {audioBlob && recordingSeconds > 0 && recordingSeconds < 10 && <div className="notice notice-warn"><span>!</span><div>This recording is under 10 seconds. Short clips give less reliable scores; aim for 20 to 30 seconds.</div></div>}
              <audio controls src={audioUrl} />
            </div>
            <button className="remove-audio" type="button" onClick={removeAudio} disabled={loading} aria-label="Remove audio" title="Remove audio">×</button>
          </div>
        )}

        <div className="analysis-actions">
          <div className="privacy-note"><span>▣</span> Your recording is analyzed to generate your results.</div>
          <button className="analyze-button" type="button" onClick={handleAnalyze} disabled={!hasAudio || loading || recording}>
            {loading ? <><span className="button-spinner" /> Analyzing your speech…</> : <>Analyze recording <span aria-hidden="true">→</span></>}
          </button>
        </div>
      </section>

      {result && (
        <section className="results-card">
          {result.stub && (
            <div className="notice notice-error" role="alert">
              <span>!</span><div><strong>Demo result</strong><br />The inference service returned demo data instead of a real model prediction. Check that the model artifacts are correctly configured before relying on this result.</div>
            </div>
          )}
          <div className="results-heading">
            <div>
              <span className="eyebrow">YOUR ANALYSIS</span>
              <h2>Your fluency snapshot</h2>
              <p>A starting point for reflecting on your speech. This is not a clinical diagnosis.</p>
            </div>
            <div className="score-circle"><strong>{result.fluencyScore ?? "—"}</strong><span>fluency score</span></div>
          </div>
          <div className="result-stats">
            <div><span>Segments reviewed</span><strong>{result.summary?.totalSegments ?? "—"}</strong></div>
            <div><span>Audio duration</span><strong>{result.summary?.durationSec != null ? `${result.summary.durationSec}s` : "—"}</strong></div>
            <div><span>Most frequent pattern</span><strong>{result.summary?.dominantIssue || "None detected"}</strong></div>
          </div>
          <ReliabilityNotice summary={result.summary} />
          <ConfidenceNotice segments={result.segments} />
          {result.segments?.length > 0 && audioUrl && <AudioTimeline file={uploadedFile || audioBlob} audioUrl={audioUrl} peaks={peaks} segments={result.segments} />}
          <MetricsPanel breakdown={result.scoreBreakdown} score={result.fluencyScore} />
          <Insights items={insights} />
          <div className="action-row">
            <button className="secondary-button" type="button" onClick={() => downloadReport({ ...result, waveform: peaks, createdAt: result.createdAt || new Date().toISOString() }, insights)}>Download PDF report</button>
            {result._id && <Link className="secondary-button" to={`/attempts/${result._id}`}>View full details <span>→</span></Link>}
            <button className="secondary-button" type="button" onClick={() => navigate("/history")}>View analysis history <span>→</span></button>
          </div>
        </section>
      )}
      <p className="disclaimer">Fluencify is designed for self-reflection and awareness. Results may be imperfect and should not replace advice from a qualified speech-language professional.</p>
    </main>
  );
}
