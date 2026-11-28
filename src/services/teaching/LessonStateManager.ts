/** Shared lesson timeline: speech and board are driven by the same events and a generation token that invalidates stale work. */
export type BoardContent =
  | { type: 'text'; text: string }
  | { type: 'equation'; expression: string }
  | { type: 'visual'; sceneRef: string }
  | { type: 'list'; items: string[] };

export interface TeachingEvent {
  lessonId: string;
  stepId: string;
  title?: string;
  boardContent?: BoardContent[];
  speech: string;
  highlight?: string[];
  requiresResponse?: boolean;
}
export interface LessonVersion { version: number; events: TeachingEvent[]; interruptions: { atStep: number; text: string; at: number }[]; }
export interface LessonState {
  lessonId: string; question: string; versions: LessonVersion[]; current: number; stepIndex: number;
  completed: number[]; status: 'idle' | 'playing' | 'paused' | 'done'; token: number; speed: number;
}

export class LessonStateManager {
  state: LessonState;
  constructor(lessonId: string, question: string, events: TeachingEvent[] = []) {
    this.state = { lessonId, question, versions: [{ version: 1, events, interruptions: [] }], current: 0, stepIndex: 0, completed: [], status: 'idle', token: 0, speed: 1 };
  }
  get events() { return this.state.versions[this.state.current].events; }
  get step(): TeachingEvent | undefined { return this.events[this.state.stepIndex]; }
  /** Every cancel/jump bumps the token; scheduled speech/board callbacks must check it before applying. */
  isCurrent(token: number) { return token === this.state.token; }
  addEvents(e: TeachingEvent[]) { this.events.push(...e); }
  play(): number { this.state.status = 'playing'; return ++this.state.token; }
  pause() { this.state.status = 'paused'; this.state.token++; }
  advance(): TeachingEvent | undefined {
    if (!this.state.completed.includes(this.state.stepIndex)) this.state.completed.push(this.state.stepIndex);
    if (this.state.stepIndex >= this.events.length - 1) { this.state.status = 'done'; return undefined; }
    this.state.stepIndex++; return this.step;
  }
  goTo(i: number): TeachingEvent | undefined {
    this.state.token++; this.state.stepIndex = Math.max(0, Math.min(i, this.events.length - 1)); this.state.status = 'paused'; return this.step;
  }
  back() { return this.goTo(this.state.stepIndex - 1); }
  interrupt(text: string, stepHint?: number) {
    const v = this.state.versions[this.state.current];
    v.interruptions.push({ atStep: this.state.stepIndex, text, at: Date.now() });
    return stepHint !== undefined ? this.goTo(stepHint) : (this.pause(), this.step);
  }
  /** Non-destructive restart: old version is kept. */
  restart(events?: TeachingEvent[]) {
    this.state.token++;
    this.state.versions.push({ version: this.state.versions.length + 1, events: events ?? [...this.events], interruptions: [] });
    this.state.current = this.state.versions.length - 1; this.state.stepIndex = 0; this.state.completed = []; this.state.status = 'idle';
  }
  setSpeed(s: number) { this.state.speed = Math.max(0.5, Math.min(2, s)); }
  /** Delay budget scales with speed so speech, writing and pauses stay in sync. */
  scaled(ms: number) { return ms / this.state.speed; }
  /** Board state at any step = all board content up to and including it. */
  boardAt(i = this.state.stepIndex): BoardContent[] { return this.events.slice(0, i + 1).flatMap((e) => e.boardContent ?? []); }
  serialize() { return JSON.stringify(this.state); }
  static parseStepReference(text: string): number | undefined {
    const m = text.toLowerCase().match(/(?:step|number|part)\s*(\d+)|(?:^|\s)(one|two|three|four|five)\b/);
    const words: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };
    if (!m) return undefined; const n = m[1] ? parseInt(m[1], 10) : words[m[2]]; return n - 1;
  }
  static classifyCommand(t: string): 'continue' | 'back' | 'repeat' | 'restart' | 'slower' | 'simpler' | 'other' {
    const s = t.toLowerCase();
    if (/start (from )?the beginning|restart/.test(s)) return 'restart';
    if (/go back|previous step/.test(s)) return 'back';
    if (/again|repeat/.test(s)) return 'repeat';
    if (/slow down|slower/.test(s)) return 'slower';
    if (/simpler|easier/.test(s)) return 'simpler';
    if (/^(ok|okay )?(continue|go on|next|carry on)/.test(s)) return 'continue';
    return 'other';
  }
}
