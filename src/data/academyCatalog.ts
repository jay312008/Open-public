export type AcademyStage =
  | 'Foundations'
  | 'Beginner'
  | 'Intermediate'
  | 'Advanced'
  | 'Practical Project';

export interface AcademyModule {
  id: string;
  stage: AcademyStage;
  title: string;
  summary: string;
  videoTopic: string;
  starterCode?: string;
  projectTask: string;
}

export interface AcademyTrack {
  id: string;
  title: string;
  category: 'Coding' | 'AI' | 'Creator' | 'Languages';
  tagline: string;
  accentColor: string;
  modules: AcademyModule[];
}

export const ACADEMY_STAGE_ORDER: AcademyStage[] = [
  'Foundations',
  'Beginner',
  'Intermediate',
  'Advanced',
  'Practical Project',
];

export const ACADEMY_TRACKS: AcademyTrack[] = [
  {
    id: 'python',
    title: 'Python Programming',
    category: 'Coding',
    tagline: 'From variables & loops to building real CLI & data tools',
    accentColor: '#2563EB',
    modules: [
      {
        id: 'py-1',
        stage: 'Foundations',
        title: 'Variables, Types & Input/Output',
        summary: 'Understand strings, integers, floats, and writing your first interactive Python script.',
        videoTopic: 'Python variables and data types for beginners',
        starterCode: 'name = input("Your name: ")\nscore = 18\nprint(f"Hello {name}, score = {score}/20")',
        projectTask: 'Write a script that asks for 3 subject marks and prints the average.',
      },
      {
        id: 'py-2',
        stage: 'Beginner',
        title: 'Conditionals & Loops',
        summary: 'Control program flow with if/elif/else, for-loops, and while-loops.',
        videoTopic: 'Python if else and loops tutorial',
        starterCode: 'for i in range(1, 6):\n    print(f"Lesson {i} complete")',
        projectTask: 'Build a GCE grade classifier (A, B, C, D, U) using if/elif/else.',
      },
      {
        id: 'py-3',
        stage: 'Intermediate',
        title: 'Functions, Lists & Dictionaries',
        summary: 'Organize reusable logic and store structured records cleanly.',
        videoTopic: 'Python functions lists and dictionaries',
        projectTask: 'Create a student flashcard dictionary with a lookup function.',
      },
      {
        id: 'py-4',
        stage: 'Advanced',
        title: 'Files, APIs & Error Handling',
        summary: 'Read/write JSON files safely and handle network or input exceptions.',
        videoTopic: 'Python JSON file handling and try except',
        projectTask: 'Save and reload quiz scores from a local JSON file.',
      },
      {
        id: 'py-5',
        stage: 'Practical Project',
        title: 'Capstone: GCE Study Planner CLI',
        summary: 'Combine everything into a working command-line study planner.',
        videoTopic: 'Python beginner project build study planner',
        projectTask: 'Complete and test your CLI planner with add, list, and mark-done commands.',
      },
    ],
  },
  {
    id: 'cpp',
    title: 'C++ Systems & Logic',
    category: 'Coding',
    tagline: 'Master fast algorithms, pointers, and object-oriented C++',
    accentColor: '#0284C7',
    modules: [
      {
        id: 'cpp-1',
        stage: 'Foundations',
        title: 'C++ Syntax, cin/cout & Compilation',
        summary: 'Learn how C++ compiles and how to work with strong static types.',
        videoTopic: 'C++ basics cin cout tutorial',
        starterCode: '#include <iostream>\nusing namespace std;\nint main() {\n  cout << "Hello LearnyMol!" << endl;\n  return 0;\n}',
        projectTask: 'Compile and run a temperature converter (Celsius to Kelvin).',
      },
      {
        id: 'cpp-2',
        stage: 'Beginner',
        title: 'Arrays, Vectors & Functions',
        summary: 'Store collections in std::vector and pass references efficiently.',
        videoTopic: 'C++ vectors and functions tutorial',
        projectTask: 'Write a function that finds the highest and lowest score in a vector.',
      },
      {
        id: 'cpp-3',
        stage: 'Intermediate',
        title: 'Pointers, References & Memory',
        summary: 'Understand stack vs heap and safe reference passing.',
        videoTopic: 'C++ pointers and references explained',
        projectTask: 'Implement a swap(int& a, int& b) utility and trace memory addresses.',
      },
      {
        id: 'cpp-4',
        stage: 'Advanced',
        title: 'Classes & Object-Oriented Design',
        summary: 'Model real systems with constructors, encapsulation, and methods.',
        videoTopic: 'C++ classes and objects OOP',
        projectTask: 'Design a StudentRecord class with GPA calculation.',
      },
      {
        id: 'cpp-5',
        stage: 'Practical Project',
        title: 'Capstone: Fast Exam Score Analyzer',
        summary: 'Build an interactive C++ console tool for ranking and statistics.',
        videoTopic: 'C++ mini project student management',
        projectTask: 'Build, test, and document your C++ Score Analyzer.',
      },
    ],
  },
  {
    id: 'ai-dev',
    title: 'AI Fundamentals & AI-Assisted Coding',
    category: 'AI',
    tagline: 'Understand LLMs, prompting, and building apps responsibly with AI',
    accentColor: '#7C5CFA',
    modules: [
      {
        id: 'ai-1',
        stage: 'Foundations',
        title: 'How LLMs & Neural Networks Work',
        summary: 'Tokens, embeddings, attention, and why models hallucinate.',
        videoTopic: 'How large language models work simply explained',
        projectTask: 'Write a 5-point summary of how tokens and context windows work.',
      },
      {
        id: 'ai-2',
        stage: 'Beginner',
        title: 'Structured Prompt Engineering',
        summary: 'Design clear role, constraints, examples, and verification prompts.',
        videoTopic: 'Prompt engineering best practices tutorial',
        projectTask: 'Create a reusable study-coach prompt that enforces step-by-step accuracy.',
      },
      {
        id: 'ai-3',
        stage: 'Intermediate',
        title: 'AI-Assisted Coding & Debugging',
        summary: 'Use AI to scaffold components, read diffs, and catch edge cases.',
        videoTopic: 'AI assisted coding workflow for developers',
        projectTask: 'Use AI to generate a small utility, then write 3 manual test cases to verify it.',
      },
      {
        id: 'ai-4',
        stage: 'Advanced',
        title: 'Tool Calling & Retrieval (RAG)',
        summary: 'Connect models to verified notes, databases, and calculators.',
        videoTopic: 'RAG retrieval augmented generation explained',
        projectTask: 'Design a notes-first Q&A flow that cites source paragraphs.',
      },
      {
        id: 'ai-5',
        stage: 'Practical Project',
        title: 'Capstone: Mini Study Assistant Spec',
        summary: 'Design and prototype a focused AI study workflow.',
        videoTopic: 'Build an AI study assistant project',
        projectTask: 'Complete your assistant spec and test it on 3 real GCE questions.',
      },
    ],
  },
  {
    id: 'creator',
    title: 'YouTube & Content Strategy',
    category: 'Creator',
    tagline: 'Plan educational scripts, hooks, thumbnails, and consistent workflows',
    accentColor: '#EA580C',
    modules: [
      {
        id: 'cr-1',
        stage: 'Foundations',
        title: 'Audience, Niche & Value Proposition',
        summary: 'Pick a clear educational or storytelling niche and define your viewer.',
        videoTopic: 'How to start an educational YouTube channel strategy',
        projectTask: 'Define your channel niche, target audience, and 5 video ideas.',
      },
      {
        id: 'cr-2',
        stage: 'Beginner',
        title: 'Hooks, Scripting & Retention',
        summary: 'Structure the first 30 seconds and keep explanations crisp.',
        videoTopic: 'YouTube script writing and hooks tutorial',
        projectTask: 'Write a 60-second hook + outline for a topic you know well.',
      },
      {
        id: 'cr-3',
        stage: 'Intermediate',
        title: 'Thumbnails, Titles & Packaging',
        summary: 'Craft honest, high-contrast thumbnails and curiosity-driven titles.',
        videoTopic: 'YouTube thumbnail and title design principles',
        projectTask: 'Draft 3 title + thumbnail concepts for your next video.',
      },
      {
        id: 'cr-4',
        stage: 'Advanced',
        title: 'Batch Production & Analytics',
        summary: 'Read CTR, average view duration, and build a sustainable schedule.',
        videoTopic: 'YouTube analytics CTR and retention explained',
        projectTask: 'Create a 4-week content calendar with realistic filming blocks.',
      },
      {
        id: 'cr-5',
        stage: 'Practical Project',
        title: 'Capstone: Launch-Ready Video Package',
        summary: 'Assemble script, title, thumbnail brief, and description.',
        videoTopic: 'YouTube video production workflow checklist',
        projectTask: 'Finalize your complete 1-video launch package.',
      },
    ],
  },
  {
    id: 'bilingual',
    title: 'English & French Mastery',
    category: 'Languages',
    tagline: 'Practical speaking, essay writing, and bilingual fluency for Cameroon',
    accentColor: '#16A34A',
    modules: [
      {
        id: 'lang-1',
        stage: 'Foundations',
        title: 'Core Grammar & Sentence Clarity',
        summary: 'Eliminate common tense, agreement, and gender/number errors.',
        videoTopic: 'English and French essential grammar comparison',
        projectTask: 'Write 5 bilingual sentences comparing present and past tenses.',
      },
      {
        id: 'lang-2',
        stage: 'Beginner',
        title: 'Everyday Conversation & Listening',
        summary: 'Build confidence in greetings, directions, and academic discussions.',
        videoTopic: 'French conversation practice for beginners',
        projectTask: 'Record or practice a 2-minute dialogue with Molly.',
      },
      {
        id: 'lang-3',
        stage: 'Intermediate',
        title: 'Structured Essays & Formal Writing',
        summary: 'Write persuasive introductions, topic sentences, and conclusions.',
        videoTopic: 'How to write a formal essay English and French',
        projectTask: 'Draft a 200-word formal paragraph in your target language.',
      },
      {
        id: 'lang-4',
        stage: 'Advanced',
        title: 'Idioms, Translation & Nuance',
        summary: 'Translate meaning naturally instead of word-for-word.',
        videoTopic: 'French to English translation techniques',
        projectTask: 'Translate a short news paragraph and annotate 3 idioms.',
      },
      {
        id: 'lang-5',
        stage: 'Practical Project',
        title: 'Capstone: Bilingual Portfolio Piece',
        summary: 'Present a polished bilingual essay or pitch.',
        videoTopic: 'Bilingual presentation skills',
        projectTask: 'Submit your polished bilingual summary for Molly feedback.',
      },
    ],
  },
];
