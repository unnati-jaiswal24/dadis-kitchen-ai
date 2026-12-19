import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mic,
  Square,
  Upload,
  Trash2,
  Sparkles,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  DEFAULT_ANDAAZ_QUESTIONS,
  analyzeTranscriptLive,
  checkBackendHealth,
  generateRecipeFromTranscript,
  generateRecipeLive,
  transcribeAudio,
} from '../services/recipeApi';
import { addRecipeToVault } from '../utils/storage';
import AudioPlayer from '../components/AudioPlayer';

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

export default function RecordPage() {
  const navigate = useNavigate();

  const [mode, setMode] = useState('live'); // 'live' | 'demo'
  const [backendStatus, setBackendStatus] = useState(null);

  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [audioUrl, setAudioUrl] = useState(null);
  const [recordedBlob, setRecordedBlob] = useState(null);
  const [recordedAudioSource, setRecordedAudioSource] = useState('');
  const [fileName, setFileName] = useState('');
  const [recordError, setRecordError] = useState('');
  const [apiError, setApiError] = useState('');

  const [transcript, setTranscript] = useState('');
  const [transcribing, setTranscribing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [generating, setGenerating] = useState(false);

  const [title, setTitle] = useState('');
  const [storyteller, setStoryteller] = useState('');
  const [region, setRegion] = useState('Punjab');
  const [collection, setCollection] = useState('Winter Warmers');

  const [questions, setQuestions] = useState([]);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);
  const [andaazAnswers, setAndaazAnswers] = useState({});
  const [analysisData, setAnalysisData] = useState(null);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    checkBackendHealth()
      .then((res) => setBackendStatus(res))
      .catch(() => setBackendStatus(null));

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const transcribeRecording = async (blob, name) => {
    setTranscribing(true);
    setApiError('');
    try {
      const res = await transcribeAudio(blob, name);
      setTranscript(res.transcript || '');
    } catch (err) {
      setApiError(err.message || 'Transcription failed. You can retry by uploading the audio again or type the transcript.');
    } finally {
      setTranscribing(false);
    }
  };

  const startRecording = async () => {
    setRecordError('');
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setFileName('');
    setRecordedBlob(null);
    setRecordedAudioSource('');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setRecordError(
          'Audio recording is not supported in this browser. You can upload an audio file instead.'
        );
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedAudioSource('recording');
        setAudioUrl(url);
        setFileName('voice-recording.webm');
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setDuration(0);

      timerRef.current = setInterval(() => {
        setDuration((prev) => prev + 1);
      }, 1000);
    } catch {
      setRecordError(
        'Microphone access was denied or unavailable. Please allow mic permissions or upload an audio file.'
      );
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleFileUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setRecordError('');
    setRecordedBlob(null);
    setRecordedAudioSource('upload');
    const url = URL.createObjectURL(file);
    setAudioUrl(url);
    setFileName(file.name);
    setDuration(0);
    transcribeRecording(file, file.name);
  };

  const clearAudio = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setRecordedBlob(null);
    setRecordedAudioSource('');
    setFileName('');
    setDuration(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAnalyze = async (event) => {
    if (event?.preventDefault) event.preventDefault();
    setApiError('');
    if (!transcript.trim() || transcript.trim().length < 10) {
      setApiError('Please provide at least a short recipe transcript before analyzing.');
      return;
    }

    if (mode === 'demo') {
      setQuestions(DEFAULT_ANDAAZ_QUESTIONS);
      setHasAnalyzed(true);
      return;
    }

    setAnalyzing(true);
    try {
      const res = await analyzeTranscriptLive({
        transcript,
        title,
        storyteller,
        region,
        collection,
      });
      setAnalysisData(res);
      setQuestions(res.clarification_questions || []);
      setHasAnalyzed(true);
    } catch (err) {
      setApiError(err.message || 'Recipe analysis failed. Check that the backend and selected model are running, then retry.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setApiError('');

    if (!transcript.trim() || transcript.trim().length < 10) {
      setApiError('Please record, upload, or type a recipe transcript before generating.');
      return;
    }

    const activeQuestions =
      questions.length > 0 ? questions : mode === 'demo' ? DEFAULT_ANDAAZ_QUESTIONS : [];

    const clarifications = activeQuestions.map((q) => ({
      id: q.id,
      phrase: q.phrase,
      question: q.question,
      answer: andaazAnswers[q.id] || '',
    }));

    setGenerating(true);
    try {
      const recipe =
        mode === 'live'
          ? await generateRecipeLive({
              transcript,
              title,
              storyteller,
              region,
              collection,
              clarifications,
            })
          : await generateRecipeFromTranscript({
              transcript,
              title,
              storyteller,
              region,
              collection,
              audioUrl,
              clarifications,
            });

      addRecipeToVault(recipe);
      navigate(`/recipe/${recipe.id}`);
    } catch (err) {
      setApiError(err.message || 'Recipe generation failed. Check that the backend and selected model are running, then retry.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="record-page mx-auto max-w-4xl px-6 py-14 lg:px-8 lg:py-20">
      <div className="border-b border-[#EAD8C0] pb-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#78866B]">
            Preserve a family recipe
          </p>

          <div className="inline-flex rounded-full border border-[#EAD8C0] bg-[#F5ECE0] p-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setMode('live');
                setApiError('');
              }}
              className={`rounded-full px-3.5 py-1.5 font-medium transition-colors ${
                mode === 'live'
                  ? 'bg-[#38251C] text-[#FFF8EE]'
                  : 'text-[#6B5347] hover:text-[#38251C]'
              }`}
            >
              Standard
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('demo');
                setApiError('');
              }}
              className={`rounded-full px-3.5 py-1.5 font-medium transition-colors ${
                mode === 'demo'
                  ? 'bg-[#78866B] text-[#FFF8EE]'
                  : 'text-[#6B5347] hover:text-[#38251C]'
              }`}
            >
              Sample Mode
            </button>
          </div>
        </div>

        <h1 className="mt-3 text-[42px] font-extrabold leading-[1.08] text-[#38251C] sm:text-[48px]">
          Record a Memory
        </h1>
        <p className="mt-3 max-w-2xl text-[18px] leading-relaxed text-[#6B5347]">
          Record or upload a voice note, review the written story, share a little more detail on measurements, and save it to your Family Cookbook.
        </p>

        {mode === 'live' && backendStatus && backendStatus.ai_provider === 'bedrock' && !backendStatus.bedrock_configured && (
          <p className="mt-3 text-xs text-[#9A4829]">
            Recipe creation is temporarily unavailable.
          </p>
        )}
      </div>

      <form
        onSubmit={(event) => handleGenerate(event)}
        className="mt-10 space-y-10"
      >
        {/* Audio Recorder & Upload Card */}
        <section className="rounded-2xl border border-[#EAD8C0] bg-[#FFF8EE] p-6 sm:p-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-[28px] font-bold text-[#38251C]">
                1. In Her Own Voice
              </h2>
              <p className="mt-1 text-[16px] text-[#6B5347]">
                Record a fresh memory or upload a voice note saved on your device.
              </p>
            </div>
            {(isRecording || duration > 0) && (
              <div className="flex items-center gap-2 rounded-full bg-[#F5ECE0] px-4 py-1.5 text-sm font-medium text-[#38251C]">
                {isRecording && (
                  <span className="h-2.5 w-2.5 rounded-full bg-[#B85C38] animate-record-pulse" />
                )}
                <span>{formatDuration(duration)}</span>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            {!isRecording ? (
              <button
                type="button"
                onClick={startRecording}
                className="inline-flex items-center gap-2 rounded-full bg-[#B85C38] px-6 py-3 text-sm font-medium text-[#FFF8EE] transition-colors hover:bg-[#9A4829]"
              >
                <Mic className="h-4 w-4" />
                Start Recording
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2 rounded-full bg-[#38251C] px-6 py-3 text-sm font-medium text-[#FFF8EE] transition-colors hover:bg-[#6B5347]"
              >
                <Square className="h-4 w-4 fill-current" />
                Stop Recording
              </button>
            )}

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#38251C]/25 px-6 py-3 text-sm font-medium text-[#38251C] transition-colors hover:border-[#B85C38] hover:text-[#B85C38]">
              <Upload className="h-4 w-4" />
              Upload Audio File
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            {audioUrl && (
              <button
                type="button"
                onClick={clearAudio}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B5347] hover:text-[#B85C38]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove audio
              </button>
            )}

            {recordedAudioSource === 'recording' && recordedBlob && (
              <button
                type="button"
                onClick={() => transcribeRecording(recordedBlob, 'voice-recording.webm')}
                disabled={transcribing}
                className="inline-flex items-center gap-2 rounded-full bg-[#78866B] px-6 py-3 text-sm font-medium text-[#FFF8EE] transition-colors hover:bg-[#657057] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {transcribing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
                {transcribing ? 'Transcribing...' : 'Transcribe Recording'}
              </button>
            )}
          </div>

          {recordError && (
            <p className="mt-4 rounded-xl border border-[#B85C38]/30 bg-[#B85C38]/10 px-4 py-3 text-sm text-[#38251C]">
              {recordError}
            </p>
          )}

          {audioUrl && (
            <div className="mt-6">
              <AudioPlayer
                audioUrl={audioUrl}
                label={fileName ? `Recorded audio · ${fileName}` : 'Playback'}
              />
            </div>
          )}

          {transcribing && (
            <div className="mt-4 flex items-center gap-2 text-xs text-[#78866B]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving audio and transcribing locally...</span>
            </div>
          )}
        </section>

        {/* Recipe Details & Editable Transcript */}
        <section className="rounded-2xl border border-[#EAD8C0] bg-[#FFF8EE] p-6 sm:p-8">
          <h2 className="text-[28px] font-bold text-[#38251C]">
            2. Recipe Details &amp; Transcript
          </h2>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium uppercase tracking-[0.14em] text-[#78866B]">
                Recipe Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Nani’s Winter Methi Thepla"
                className="mt-2 w-full rounded-xl border border-[#EAD8C0] bg-[#FFF8EE] px-4 py-2.5 text-sm text-[#38251C] focus:border-[#B85C38] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-[0.14em] text-[#78866B]">
                Storyteller
              </label>
              <input
                type="text"
                value={storyteller}
                onChange={(e) => setStoryteller(e.target.value)}
                placeholder="e.g., Dadi / Grandma"
                className="mt-2 w-full rounded-xl border border-[#EAD8C0] bg-[#FFF8EE] px-4 py-2.5 text-sm text-[#38251C] focus:border-[#B85C38] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-[0.14em] text-[#78866B]">
                Region / Heritage
              </label>
              <input
                type="text"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="e.g., Gujarat, Punjab, Kerala"
                className="mt-2 w-full rounded-xl border border-[#EAD8C0] bg-[#FFF8EE] px-4 py-2.5 text-sm text-[#38251C] focus:border-[#B85C38] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-[0.14em] text-[#78866B]">
                Collection
              </label>
              <select
                value={collection}
                onChange={(e) => setCollection(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[#EAD8C0] bg-[#FFF8EE] px-4 py-2.5 text-sm text-[#38251C] focus:border-[#B85C38] focus:outline-none"
              >
                <option value="Winter Warmers">Winter Warmers</option>
                <option value="Heirloom Classics">Heirloom Classics</option>
                <option value="Evening Rituals">Evening Rituals</option>
              </select>
            </div>
          </div>

          <div className="mt-6">
            <label className="block text-xs font-medium uppercase tracking-[0.14em] text-[#78866B]">
              Editable Recipe Transcript (Hindi, Hinglish, or English)
            </label>
            <textarea
              rows={6}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Paste or type a spoken recipe transcript, e.g. 'Kadhai mein thoda sa ghee daalein aur andaaze se...'"
              className="mt-2 w-full rounded-xl border border-[#EAD8C0] bg-[#FFF8EE] p-4 text-sm leading-relaxed text-[#38251C] focus:border-[#B85C38] focus:outline-none"
            />
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={(event) => handleAnalyze(event)}
              disabled={analyzing || !transcript.trim()}
              className="inline-flex items-center gap-2 rounded-full border border-[#38251C] px-6 py-2.5 text-sm font-medium text-[#38251C] transition-colors hover:bg-[#38251C] hover:text-[#FFF8EE] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing Transcript...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Review Details
                </>
              )}
            </button>
          </div>
        </section>

        {analysisData && (
          <section className="rounded-2xl border border-[#EAD8C0] bg-[#FFF8EE] p-6 sm:p-8">
            <h2 className="text-[28px] font-bold text-[#38251C]">Reviewed Recipe Details</h2>
            <div className="mt-5 grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="text-lg font-semibold text-[#38251C]">Ingredients</h3>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#6B5347]">
                  {(analysisData.ingredients || []).map((ingredient, index) => (
                    <li key={`${ingredient.item}-${index}`}>
                      {ingredient.item} — {ingredient.amount || 'unspecified'}
                    </li>
                  ))}
                  {(analysisData.ingredients || []).length === 0 && (
                    <li>No ingredients returned.</li>
                  )}
                </ul>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-[#38251C]">Cooking Steps</h3>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[#6B5347]">
                  {(analysisData.steps || []).map((step, index) => (
                    <li key={`${step.title}-${index}`}>
                      {step.title ? `${step.title}: ` : ''}{step.instruction}
                    </li>
                  ))}
                  {(analysisData.steps || []).length === 0 && (
                    <li>No cooking steps returned.</li>
                  )}
                </ol>
              </div>
            </div>
          </section>
        )}

        {apiError && (
          <div className="flex items-start gap-3 rounded-2xl border border-[#B85C38]/40 bg-[#B85C38]/10 px-5 py-4 text-sm text-[#38251C]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B85C38]" />
            <div>
              <p className="font-medium text-[#9A4829]">
                Unable to continue right now
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#38251C]">{apiError}</p>
            </div>
          </div>
        )}

        {/* Signature Andaaz Decoder Section */}
        <section className="rounded-2xl border border-[#78866B]/40 bg-[#E9ECE4]/60 p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#78866B]">
                Family Notes
              </p>
              <h2 className="mt-2 font-serif text-2xl font-medium text-[#38251C]">
                A Little More Detail
              </h2>
              <p className="font-hand mt-1 text-xl text-[#B85C38]">
                clarifying Dadi’s unspoken measurements…
              </p>
              <p className="mt-1 text-sm text-[#6B5347]">
                {hasAnalyzed
                  ? 'Share any extra details below before saving the recipe to your cookbook.'
                  : 'Click “Review Details” above to surface any gentle questions about measurements or timing.'}
              </p>
            </div>
            <Sparkles className="h-5 w-5 shrink-0 text-[#78866B]" />
          </div>

          {hasAnalyzed && questions.length === 0 ? (
            <p className="mt-5 rounded-xl border border-[#EAD8C0] bg-[#FFF8EE] p-4 text-sm text-[#6B5347]">
              No ambiguous phrases were detected in this transcript. You can proceed directly to Generate Recipe.
            </p>
          ) : (
            <div className="mt-6 space-y-5">
              {(questions.length > 0 ? questions : []).map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-[#EAD8C0] bg-[#FFF8EE] p-4"
                >
                  <p className="font-serif text-lg italic text-[#B85C38]">{q.phrase}</p>
                  <p className="mt-1 text-sm font-medium text-[#38251C]">{q.question}</p>
                  {q.reason && <p className="mt-1 text-xs text-[#6B5347]">{q.reason}</p>}
                  <input
                    type="text"
                    value={andaazAnswers[q.id] || ''}
                    onChange={(e) =>
                      setAndaazAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Type your clarification (or leave blank to keep marked unresolved)"
                    className="mt-3 w-full rounded-lg border border-[#EAD8C0] bg-[#FFF8EE] px-3.5 py-2 text-sm text-[#38251C] focus:border-[#B85C38] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="flex flex-col items-start justify-between gap-4 pt-2 sm:flex-row sm:items-center">
          <p className="text-xs text-[#6B5347]">
            {mode === 'live'
              ? 'Saved to your Family Cookbook.'
              : 'Sample mode active · Not verified against a live recipe review.'}
          </p>
          <button
            type="submit"
            disabled={generating || !transcript.trim()}
            className="inline-flex items-center gap-2 rounded-full bg-[#B85C38] px-8 py-3.5 text-sm font-medium text-[#FFF8EE] transition-colors hover:bg-[#9A4829] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating Recipe...
              </>
            ) : (
              'Create My Recipe'
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
