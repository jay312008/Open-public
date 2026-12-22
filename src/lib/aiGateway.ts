import { LiveLessonStep } from '@/types/models';
import { ChatWidgetSpec } from '@/components/chat/ChatVisualWidget';
import { formatMathText } from '@/lib/formatMathText';

function resolveGatewayUrl(): string {
  const configured = process.env.EXPO_PUBLIC_AI_GATEWAY_URL ?? '';
  if (configured && !configured.includes('your-ai-gateway') && !configured.includes('your-project-id')) {
    return configured.replace(/\/$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.hostname?.endsWith('.vercel.app')) {
    return '/api/ai';
  }
  return '';
}

const AI_GATEWAY_URL = resolveGatewayUrl();

export const isLiveAIGatewayConfigured = Boolean(AI_GATEWAY_URL);

export interface AIResponse<T> {
  data: T;
  source: 'live-gateway' | 'local-prototype';
  error?: string;
}

async function postToGatewayDetailed<T>(
  path: string,
  body: Record<string, unknown>,
  timeoutMs = 28000
): Promise<{ data: T | null; error?: string }> {
  if (!isLiveAIGatewayConfigured) return { data: null };
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(`${AI_GATEWAY_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      ...(controller ? { signal: controller.signal } : {}),
    });
    const text = await res.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      const msg =
        (parsed && typeof parsed.error === 'string' && parsed.error) ||
        `HTTP ${res.status}: ${text.slice(0, 180)}`;
      return { data: null, error: msg };
    }
    return { data: parsed as T };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Network error calling AI gateway',
    };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function postToGateway<T>(path: string, body: Record<string, unknown>): Promise<T | null> {
  const { data } = await postToGatewayDetailed<T>(path, body);
  return data;
}

export interface MollyChatReply {
  heading?: string;
  definition?: string;
  text: string;
  equation?: string;
  steps?: { title: string; detail: string; calculation?: string; intermediateResult?: string }[];
  finalAnswer?: string;
  example?: string;
  tip?: string;
  widgets?: ChatWidgetSpec[];
}

function sanitizeMollyReply(raw: MollyChatReply): MollyChatReply {
  let out: MollyChatReply = { ...raw };
  const t = (out.text ?? '').trim();
  // Defense-in-depth: if text ever looks like raw JSON, unpack it cleanly so code never shows in UI
  if (t.startsWith('{') && (t.includes('"heading"') || t.includes('"text"'))) {
    try {
      const parsed = JSON.parse(t.replace(/\\(?!["\\/bfnrtu])/g, '\\\\')) as Partial<MollyChatReply>;
      if (parsed.text || parsed.heading) {
        out = {
          ...out,
          ...parsed,
          text: parsed.text ?? parsed.heading ?? out.text,
        };
      }
    } catch {
      const m = t.match(/"text"\s*:\s*"((?:[^"\\]|\\.)*)"/s);
      if (m && m[1]) {
        out.text = m[1].replace(/\\"/g, '"').replace(/\\n/g, '\n');
      }
    }
  }
  const toSafeStr = (v: unknown): string | undefined => {
    if (v === null || v === undefined) return undefined;
    if (typeof v === 'string') return v;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (Array.isArray(v)) {
      return v.map((item) => toSafeStr(item)).filter(Boolean).join('\n');
    }
    if (typeof v === 'object') {
      const vals = Object.entries(v as Record<string, unknown>)
        .map(([k, val]) => {
          const s = toSafeStr(val);
          return s ? `${k}: ${s}` : '';
        })
        .filter(Boolean);
      return vals.length > 0 ? vals.join('\n') : undefined;
    }
    return undefined;
  };

  const cleanStr = (v: unknown): string | undefined => {
    const s = toSafeStr(v);
    if (!s) return undefined;
    return formatMathText(s).trim();
  };

  const safeSteps = Array.isArray(out.steps)
    ? out.steps
        .map((st: unknown, idx: number) => {
          if (typeof st === 'string') {
            return { title: `Step ${idx + 1}`, detail: cleanStr(st) ?? st };
          }
          if (st && typeof st === 'object') {
            const obj = st as Record<string, unknown>;
            const title = cleanStr(obj.title) ?? `Step ${idx + 1}`;
            const detail = cleanStr(obj.detail ?? obj.description ?? obj.text) ?? '';
            return { title, detail };
          }
          return null;
        })
        .filter((x): x is { title: string; detail: string } => Boolean(x && (x.title || x.detail)))
    : undefined;

  return {
    ...out,
    heading: cleanStr(out.heading),
    text: cleanStr(out.text) ?? 'Here is the explanation.',
    equation: cleanStr(out.equation),
    example: cleanStr(out.example),
    tip: cleanStr(out.tip),
    steps: safeSteps,
    widgets: Array.isArray(out.widgets) ? out.widgets : undefined,
  };
}

export interface GeneratedTimetableSlot {
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  timeRange: string;
  subjectName: string;
  topic: string;
  priority?: 'weak_point' | 'core' | 'revision';
  reason?: string;
}

export async function generateAITimetableAPI(input: {
  examDate: string;
  subjects: string[];
  educationLevel: string;
  weakTopics: string[];
  recentActivity: string[];
  recentConversations?: string[];
  timetableStyle?: 'exam_crunch' | 'balanced_weekly' | 'pomodoro_sprints' | 'weekend_deep_dive';
  preferredTimeWindow?: string;
  availableTopicsBySubject?: Record<string, { unread: string[]; completed: string[] }>;
}): Promise<AIResponse<GeneratedTimetableSlot[]>> {
  if (isLiveAIGatewayConfigured) {
    const remote = await postToGatewayDetailed<{ slots?: GeneratedTimetableSlot[] }>(
      '/timetable',
      input
    );
    if (remote.data?.slots && Array.isArray(remote.data.slots) && remote.data.slots.length > 0) {
      return { data: remote.data.slots, source: 'live-gateway' };
    }
  }

  const days: GeneratedTimetableSlot['day'][] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const subs = input.subjects.length ? input.subjects : ['Mathematics', 'Physics'];
  const fallback: GeneratedTimetableSlot[] = days.slice(0, 7).map((d, idx) => {
    const sub = subs[idx % subs.length];
    const unreadList = input.availableTopicsBySubject?.[sub]?.unread ?? [];
    const exactTopic = unreadList[Math.floor(idx / subs.length) % Math.max(1, unreadList.length)];
    const weak = input.weakTopics[idx];
    return {
      day: d,
      timeRange:
        input.timetableStyle === 'pomodoro_sprints'
          ? '18:00 – 18:45'
          : idx >= 5
            ? '10:00 – 12:00'
            : '18:00 – 19:30',
      subjectName: sub,
      topic: exactTopic || weak || `Core ${sub} Revision`,
      priority: weak ? 'weak_point' : 'core',
    };
  });
  return { data: fallback, source: 'local-prototype' };
}

export interface TopicNoteSection {
  heading: string;
  body: string;
  visualPlaceholder?: {
    id: string;
    title: string;
    description: string;
    imagePrompt: string;
    visualType?: 'illustration' | 'diagram' | 'cross_section';
    subject?: string;
  };
  codePreview?: {
    language: 'html' | 'python';
    title?: string;
    code: string;
    expectedOutput?: string;
    explanation?: string;
  };
}

export interface GeneratedTopicNotes {
  title: string;
  introduction?: string;
  objectives?: string[];
  keyTerms?: { term: string; definition: string }[];
  sections: TopicNoteSection[];
  workedExample?: string;
  commonMistakes?: string;
  examTip?: string;
  summaryPoints?: string[];
  exercises?: { question: string; solution: string }[];
  widgets?: ChatWidgetSpec[];
  referenceSource?: string;
}

function sanitizeTopicNotes(raw: GeneratedTopicNotes): GeneratedTopicNotes {
  const cleanSections = (Array.isArray(raw.sections) ? raw.sections : [])
    .map((sec, idx): TopicNoteSection | null => {
      if (!sec || typeof sec !== 'object') return null;
      const heading = formatMathText(sec.heading ?? '').trim();
      const body = formatMathText(sec.body ?? '').trim();
      if (!heading && !body) return null;
      const vp =
        sec.visualPlaceholder &&
        typeof sec.visualPlaceholder === 'object' &&
        (sec.visualPlaceholder.title || sec.visualPlaceholder.imagePrompt)
          ? {
              id: String(sec.visualPlaceholder.id || `vis-${idx + 1}`),
              title: String(sec.visualPlaceholder.title || heading || 'Educational Illustration').trim(),
              description: String(
                sec.visualPlaceholder.description || `Visual diagram illustrating ${heading || 'this concept'}.`
              ).trim(),
              imagePrompt: String(
                sec.visualPlaceholder.imagePrompt || sec.visualPlaceholder.title || heading
              ).trim(),
              visualType: sec.visualPlaceholder.visualType,
              subject: sec.visualPlaceholder.subject,
            }
          : undefined;
      const cp =
        sec.codePreview &&
        typeof sec.codePreview === 'object' &&
        typeof sec.codePreview.code === 'string' &&
        sec.codePreview.code.trim().length > 0
          ? {
              language: (sec.codePreview.language === 'python' ? 'python' : 'html') as 'html' | 'python',
              title: sec.codePreview.title ? String(sec.codePreview.title).trim() : undefined,
              code: sec.codePreview.code,
              expectedOutput: sec.codePreview.expectedOutput
                ? String(sec.codePreview.expectedOutput)
                : undefined,
              explanation: sec.codePreview.explanation ? String(sec.codePreview.explanation) : undefined,
            }
          : undefined;
      return {
        heading: heading || 'Key Concept',
        body,
        ...(vp ? { visualPlaceholder: vp } : {}),
        ...(cp ? { codePreview: cp } : {}),
      };
    })
    .filter((s): s is TopicNoteSection => Boolean(s && s.body.length > 0));

  return {
    ...raw,
    title: formatMathText(raw.title ?? '').trim(),
    introduction: raw.introduction ? formatMathText(raw.introduction).trim() : undefined,
    objectives: Array.isArray(raw.objectives)
      ? raw.objectives.map((o) => formatMathText(o).trim()).filter(Boolean)
      : undefined,
    keyTerms: Array.isArray(raw.keyTerms)
      ? raw.keyTerms
          .map((kt) => ({
            term: formatMathText(kt?.term ?? '').trim(),
            definition: formatMathText(kt?.definition ?? '').trim(),
          }))
          .filter((kt) => kt.term && kt.definition)
      : undefined,
    sections: cleanSections,
    workedExample: raw.workedExample ? formatMathText(raw.workedExample).trim() : undefined,
    commonMistakes: raw.commonMistakes ? formatMathText(raw.commonMistakes).trim() : undefined,
    examTip: raw.examTip ? formatMathText(raw.examTip).trim() : undefined,
    summaryPoints: Array.isArray(raw.summaryPoints)
      ? raw.summaryPoints.map((sp) => formatMathText(sp).trim()).filter(Boolean)
      : undefined,
    exercises: Array.isArray(raw.exercises)
      ? raw.exercises
          .map((ex) => ({
            question: formatMathText(ex?.question ?? '').trim(),
            solution: formatMathText(ex?.solution ?? '').trim(),
          }))
          .filter((ex) => ex.question)
      : undefined,
    referenceSource: raw.referenceSource,
  };
}

export async function generateTopicNotesAPI(input: {
  subject: string;
  level: string;
  topic: string;
  mode?: 'initial' | 'continue';
  previousSections?: string[];
}): Promise<AIResponse<GeneratedTopicNotes>> {
  if (isLiveAIGatewayConfigured) {
    const remote = await postToGatewayDetailed<GeneratedTopicNotes>('/topic-notes', input);
    if (remote.data?.sections?.length) {
      const cleaned = sanitizeTopicNotes(remote.data);
      if (cleaned.sections.length > 0) {
        return { data: cleaned, source: 'live-gateway' };
      }
    }
  }
  return {
    source: 'local-prototype',
    data: {
      title: `${input.topic} — Study Notes`,
      sections: [
        {
          heading: 'Core Principles',
          body: `Understand the fundamental definitions and laws governing ${input.topic} in ${input.level} ${input.subject}.`,
        },
        {
          heading: 'Exam Application',
          body: 'Always state the formula first, substitute SI units clearly, and show intermediate steps for method marks.',
        },
      ],
      workedExample: `Apply the core relationship for ${input.topic} step by step to a standard past-paper question.`,
      examTip: 'Highlight units and key terms — GCE examiners award marks for precise terminology.',
    },
  };
}

export async function generateFlashcardsAPI(input: {
  subject: string;
  topic: string;
  count: 10 | 20;
}): Promise<AIResponse<{ front: string; back: string }[]>> {
  if (isLiveAIGatewayConfigured) {
    const remote = await postToGatewayDetailed<{ cards?: { front: string; back: string }[] }>(
      '/flashcards',
      input
    );
    if (remote.data?.cards?.length) {
      return {
        data: remote.data.cards.map((c) => ({
          front: formatMathText(c.front),
          back: formatMathText(c.back),
        })),
        source: 'live-gateway',
      };
    }
  }
  const fallback = Array.from({ length: input.count }, (_, i) => ({
    front: `${input.topic} · Flashcard #${i + 1}: Explain key concept ${i + 1}`,
    back: `Core revision point #${i + 1} for ${input.subject} — ${input.topic}.`,
  }));
  return { data: fallback, source: 'local-prototype' };
}

export interface EssayGradeResult {
  score: number;
  strengths: string;
  missing: string;
  modelAnswer: string;
}

export async function gradeEssayAnswerAPI(input: {
  subject: string;
  topic: string;
  answer: string;
}): Promise<AIResponse<EssayGradeResult>> {
  if (isLiveAIGatewayConfigured) {
    const remote = await postToGatewayDetailed<EssayGradeResult>('/grade-essay', input);
    if (remote.data && typeof remote.data.score === 'number') {
      return {
        data: {
          score: remote.data.score,
          strengths: formatMathText(remote.data.strengths ?? ''),
          missing: formatMathText(remote.data.missing ?? ''),
          modelAnswer: formatMathText(remote.data.modelAnswer ?? ''),
        },
        source: 'live-gateway',
      };
    }
  }
  const words = input.answer.trim().split(/\s+/).length;
  const est = Math.min(92, Math.max(45, words * 3));
  return {
    source: 'local-prototype',
    data: {
      score: est,
      strengths: 'Clear attempt addressing the topic in your own words.',
      missing: 'Add a concrete worked example and explicit key definitions for full marks.',
      modelAnswer: `A top-scoring ${input.subject} answer on ${input.topic} defines the core concept clearly, states the relevant rule/formula, and illustrates it with one concise example.`,
    },
  };
}

export async function askMollyAI(
  question: string,
  subject?: string,
  learningContext?: string,
  history?: { role: 'user' | 'assistant'; content: string }[],
  companionName?: string,
  educationLevel?: string,
  imageBase64?: string,
  extra?: {
    explanationLevel?: 'easy' | 'medium' | 'advanced';
    sourceNotes?: string;
    clarificationAction?: string;
    personalityContext?: string;
  }
): Promise<AIResponse<MollyChatReply>> {
  if (isLiveAIGatewayConfigured) {
    const remote = await postToGatewayDetailed<MollyChatReply>('/chat', {
      question,
      subject,
      learningContext,
      history,
      companionName,
      educationLevel,
      imageBase64,
      ...(extra ?? {}),
    });
    if (remote.data && remote.data.text) {
      return { data: sanitizeMollyReply(remote.data), source: 'live-gateway' };
    }
    if (remote.error) {
      return {
        source: 'live-gateway',
        error: remote.error,
        data: {
          heading: 'Live AI Gateway Error',
          text: `Your Vercel server returned an error instead of a live AI answer:\n\n${remote.error}\n\nCheck Vercel → Project Settings → Environment Variables and make sure NVIDIA_API_KEY is saved and redeployed.`,
        },
      };
    }
  }

  // Offline / GitHub Pages prototype fallback (only used when no live gateway URL is present)
  const q = question.toLowerCase().trim();
  const isGreeting =
    /^(hi|hey|hello|yo|sup|hiya|good morning|good afternoon|good evening|how are you|what'?s up)[!.,?\s]*$/.test(
      q
    );
  if (isGreeting) {
    return {
      source: 'local-prototype',
      data: {
        heading: "Hey there! I'm Molly.",
        text: 'What are we studying today? Ask me to graph any equation (like y = 2x + 3 or y = sin(x)), describe waves, or explain a science topic!',
      },
    };
  }

  // Dynamic equation extraction even in offline mode (e.g. "graph y = 2x + 3" or "plot sin(x)")
  const eqMatch = question.match(/y\s*=\s*([0-9a-zA-Z+\-*/^().\s²³]+)/i);
  if (eqMatch && eqMatch[1]) {
    const expr = eqMatch[1].trim();
    return {
      source: 'local-prototype',
      data: {
        heading: `Graph of y = ${expr}`,
        text: `Here is the live interactive plot of y = ${expr}. You can edit the equation directly on the graph board below to explore how it changes!`,
        equation: `y = ${expr}`,
        widgets: [
          {
            type: 'function_plot',
            title: `Graph of y = ${expr}`,
            expression: expr,
            caption: 'Edit the equation above or tap Zoom +/- to inspect the curve',
          },
        ],
      },
    };
  }

  if (q.includes('wave')) {
    return {
      source: 'local-prototype',
      data: {
        heading: "Let's break down Waves step by step!",
        text: 'A wave transfers energy from one place to another without permanently moving matter.',
        equation: 'v = f × λ   (Wave Speed = Frequency × Wavelength)',
        steps: [
          { title: 'Transverse Waves', detail: 'Particles vibrate perpendicular to wave travel (light, water ripples).' },
          { title: 'Longitudinal Waves', detail: 'Particles vibrate parallel in compressions & rarefactions (sound).' },
        ],
        example: 'If f = 50 Hz and λ = 2 m, wave speed v = 50 × 2 = 100 m/s.',
        widgets: [
          { type: 'wave', title: 'Interactive Wave & Ruler Board', variant: 'transverse', frequency: 2, amplitude: 26 },
          {
            type: 'calculator',
            title: 'Wave Speed Calculator (v = f · λ)',
            formulaExpr: 'f * l',
            resultLabel: 'Wave Speed (m/s)',
            variables: [
              { name: 'f', label: 'Freq f (Hz)', defaultValue: 50 },
              { name: 'l', label: 'λ (m)', defaultValue: 2 },
            ],
          },
        ],
      },
    };
  }

  if (q.includes('quadratic') || q.includes('parabola')) {
    return {
      source: 'local-prototype',
      data: {
        heading: "Let's break down Quadratic Equations step by step.",
        text: 'A quadratic equation is a second-degree polynomial equation in standard form:',
        equation: 'ax² + bx + c = 0   where a ≠ 0',
        steps: [
          { title: 'Identify a, b and c.', detail: 'These are the coefficients in the equation.' },
          { title: 'Find the roots.', detail: 'Factor or apply x = (-b ± √(b² - 4ac)) / 2a.' },
        ],
        example: 'For y = x² - 4x + 3, the roots are x = 1 and x = 3, with vertex at (2, -1).',
        widgets: [
          {
            type: 'function_plot',
            title: 'Graph of y = x² - 4x + 3',
            expression: 'x^2 - 4*x + 3',
            points: [
              { x: 1, y: 0, label: '(1,0)' },
              { x: 3, y: 0, label: '(3,0)' },
              { x: 2, y: -1, label: 'Vertex (2,-1)' },
            ],
            caption: 'Edit the equation above to plot any other curve live!',
          },
          {
            type: 'calculator',
            title: 'Discriminant Calculator (Δ = b² - 4ac)',
            formulaExpr: 'b^2 - 4*a*c',
            resultLabel: 'Discriminant Δ',
            variables: [
              { name: 'a', label: 'a', defaultValue: 1 },
              { name: 'b', label: 'b', defaultValue: -4 },
              { name: 'c', label: 'c', defaultValue: 3 },
            ],
          },
        ],
      },
    };
  }

  return {
    source: 'local-prototype',
    data: {
      heading: `Offline Preview Mode`,
      text: `You are viewing the static preview (no live AI server attached). Open your Vercel .vercel.app deployment to get live NVIDIA AI answers and custom diagrams for "${question}"!`,
    },
  };
}

export interface LiveTeacherRequestOptions {
  subject?: string;
  currentTopic?: string;
  recentContext?: string;
  sourceNotes?: string;
  isContinuation?: boolean;
  startStepNumber?: number;
  explanationLevel?: 'easy' | 'medium' | 'advanced';
  educationLevel?: string;
  teacherName?: string;
  personalityName?: string;
  personalityDirective?: string;
  language?: string;
  detail?: 'concise' | 'balanced' | 'detailed';
}

export interface StepClarificationReply {
  clarificationTitle: string;
  prerequisiteNote?: string;
  boardContent: string;
  speechText: string;
  bridgeToNextStep?: string;
  checkQuestion?: string;
}

export async function clarifyLiveLessonStep(params: {
  stepLabel: string;
  stepIndex: number;
  stepContent: string;
  stepExplanation: string;
  precedingSteps?: string;
  nextStepPreview?: string;
  studentRequest: string;
  clarificationAction?: string;
  explanationLevel?: 'easy' | 'medium' | 'advanced';
  subject?: string;
  topic?: string;
  educationLevel?: string;
  teacherName?: string;
  personalityName?: string;
  personalityDirective?: string;
  sourceNotes?: string;
}): Promise<StepClarificationReply | null> {
  const res = await postToGatewayDetailed<StepClarificationReply>('/live-teacher/clarify-step', params, 35000);
  if (!res.data || !res.data.speechText) return null;
  return {
    clarificationTitle: formatMathText(res.data.clarificationTitle || `Clarifying Step ${params.stepIndex + 1}`),
    prerequisiteNote: res.data.prerequisiteNote ? formatMathText(res.data.prerequisiteNote) : undefined,
    boardContent: formatMathText(res.data.boardContent || res.data.speechText),
    speechText: formatMathText(res.data.speechText),
    bridgeToNextStep: res.data.bridgeToNextStep ? formatMathText(res.data.bridgeToNextStep) : undefined,
    checkQuestion: res.data.checkQuestion ? formatMathText(res.data.checkQuestion) : undefined,
  };
}

export async function generateLiveLessonSteps(
  topic: string,
  teacherOpts?: LiveTeacherRequestOptions
): Promise<AIResponse<LiveLessonStep[]>> {
  const payload = {
    topic,
    ...(teacherOpts ?? {}),
  };
  let attempt = await postToGatewayDetailed<unknown[]>('/live-teacher/plan', payload, 58000);
  if (!Array.isArray(attempt.data) || attempt.data.length === 0) {
    // Automatic single retry for transient AI cold-start or JSON glitches
    attempt = await postToGatewayDetailed<unknown[]>('/live-teacher/plan', payload, 48000);
  }
  const remote = attempt.data;
  if (Array.isArray(remote) && remote.length > 0) {
    const normalized: LiveLessonStep[] = remote
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => {
        const be = (
          item.boardElement && typeof item.boardElement === 'object' ? item.boardElement : item
        ) as Record<string, unknown>;
        const label = String(be.label ?? item.label ?? `Step ${idx + 1}`);
        const content = String(be.content ?? item.content ?? label);
        const explanation = String(be.explanation ?? item.explanation ?? item.speechText ?? content);
        const speechText = String(item.speechText ?? explanation ?? content);
        const rawType = String(be.type ?? 'step');
        const safeType: LiveLessonStep['boardElement']['type'] =
          rawType === 'title' ||
          rawType === 'equation' ||
          rawType === 'step' ||
          rawType === 'diagram' ||
          rawType === 'note'
            ? rawType
            : 'step';
        const highlight = Array.isArray(be.highlight)
          ? be.highlight.map((h) => String(h))
          : Array.isArray(item.highlight)
            ? item.highlight.map((h) => String(h))
            : undefined;
        return {
          id: String(item.id ?? `step-${idx + 1}`),
          speechText: formatMathText(speechText),
          durationMs: Number(item.durationMs) || 4500,
          boardElement: {
            id: String(be.id ?? `el-${idx + 1}`),
            type: safeType,
            label: formatMathText(label),
            content: formatMathText(content),
            explanation: formatMathText(explanation),
            ...(highlight && highlight.length > 0 ? { highlight: highlight.map((h) => formatMathText(h)) } : {}),
            ...(Array.isArray(be.widgets) ? { widgets: be.widgets } : {}),
            ...(be.visual && typeof be.visual === 'object' ? { visual: be.visual as LiveLessonStep['boardElement']['visual'] } : {}),
            ...(Array.isArray(be.annotations) ? { annotations: be.annotations as LiveLessonStep['boardElement']['annotations'] } : {}),
          },
        };
      });
    if (normalized.length > 0) {
      return { data: normalized, source: 'live-gateway' };
    }
  }

  // Never hijack an unrelated topic with a hardcoded Quadratic Equations lesson!
  return {
    source: 'local-prototype',
    data: [],
    error: attempt.error || `Could not generate live steps for "${topic}" right now. Tap Replay to retry.`,
  };
}

export async function generateExamPredictions(params: {
  examType: string;
  subject: string;
  topic: string;
}): Promise<
  AIResponse<
    { id: string; question: string; probability: 'High' | 'Medium'; markingTip: string }[]
  >
> {
  const remote = await postToGateway<
    { id: string; question: string; probability: 'High' | 'Medium'; markingTip: string }[]
  >('/exam-predictor', params);
  if (remote) {
    return {
      data: remote.map((item) => ({
        ...item,
        question: formatMathText(item.question ?? ''),
        markingTip: formatMathText(item.markingTip ?? ''),
      })),
      source: 'live-gateway',
    };
  }

  return {
    source: 'local-prototype',
    data: [
      {
        id: 'pred-1',
        question: `Solve and interpret a multi-step ${params.topic} problem under ${params.examType} marking criteria.`,
        probability: 'High',
        markingTip: 'Show all intermediate working clearly — method marks account for 60% of the score.',
      },
      {
        id: 'pred-2',
        question: `Compare two key principles in ${params.topic} (${params.subject}) using a labeled diagram or formula.`,
        probability: 'High',
        markingTip: 'Include units and state definitions concisely before giving your example.',
      },
      {
        id: 'pred-3',
        question: `Apply ${params.topic} to a real-world scenario and justify your conclusion.`,
        probability: 'Medium',
        markingTip: 'Check edge cases and round final numerical answers to 2 decimal places.',
      },
    ],
  };
}

export async function generateQuizQuestions(params: {
  subject: string;
  topic: string;
  count: number;
  difficulty: string;
}): Promise<
  AIResponse<
    { id: string; prompt: string; options: string[]; correctIndex: number; explanation: string }[]
  >
> {
  const remote = await postToGateway<
    | { questions?: { id: string; prompt: string; options: string[]; correctIndex: number; explanation: string }[] }
    | { id: string; prompt: string; options: string[]; correctIndex: number; explanation: string }[]
  >('/quiz-generator', params);
  const remoteList = Array.isArray(remote) ? remote : remote?.questions;
  if (remoteList && remoteList.length > 0) {
    return {
      data: remoteList.map((q) => ({
        ...q,
        prompt: formatMathText(q.prompt ?? ''),
        options: Array.isArray(q.options) ? q.options.map((o) => formatMathText(o ?? '')) : [],
        explanation: formatMathText(q.explanation ?? ''),
      })),
      source: 'live-gateway',
    };
  }

  const targetCount = Math.min(20, Math.max(1, params.count));
  const fallback = Array.from({ length: targetCount }, (_, i) => ({
    id: `q-${i + 1}`,
    prompt: `Question ${i + 1} (${params.difficulty}): Which principle best applies to ${params.topic} in ${params.subject}?`,
    options: [
      `Apply core ${params.topic} definitions and SI units accurately`,
      'Ignore boundary conditions and skip working steps',
      'Assume all variables remain constant in every scenario',
      'Memorize unrelated formulas without context',
    ],
    correctIndex: 0,
    explanation: `In ${params.subject} (${params.topic}), applying exact definitions and clear step-by-step reasoning earns full marks.`,
  }));
  return {
    source: 'local-prototype',
    data: fallback,
  };
}
