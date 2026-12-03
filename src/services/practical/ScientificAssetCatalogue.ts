import { ChatWidgetSpec, DiagramPrimitive } from '@/components/chat/ChatVisualWidget';

export type PracticalSubject =
  | 'Physics'
  | 'Chemistry'
  | 'Biology'
  | 'ICT / Computer Science'
  | 'Food & Nutrition'
  | 'General Science';

export type VisualEngineTarget = 'asset_canvas' | 'sim_2d' | 'sim_3d' | 'hybrid';

export interface AssetConnectionPoint {
  id: string;
  label: string;
  dx: number;
  dy: number;
}

export interface ScientificAssetMetadata {
  id: string;
  name: string;
  subject: PracticalSubject;
  category: string;
  topics: string[];
  supportedEngine: VisualEngineTarget;
  configurations: Record<string, string[] | { min: number; max: number; unit: string }>;
  dimensions: { width: number; height: number };
  connectionPoints: AssetConnectionPoint[];
  movable: boolean;
  interactive: boolean;
  animatable: boolean;
  labels: string[];
  scientificConstraints: string[];
  accessibilityDescription: string;
  version: string;
}

/**
 * Extensible Scientific Asset Catalogue for LearnyMol Practical Lab (Engine A).
 * New subjects and apparatus can be registered dynamically without modifying the renderer.
 */
export const SCIENTIFIC_ASSET_CATALOGUE: ScientificAssetMetadata[] = [
  // ==================== PHYSICS ====================
  {
    id: 'phys_pendulum_assembly',
    name: 'Simple Pendulum (Stand, String & Bob)',
    subject: 'Physics',
    category: 'Mechanics & Oscillations',
    topics: ['Simple Harmonic Motion', 'Measurement of g', 'Oscillations'],
    supportedEngine: 'sim_3d',
    configurations: {
      length: { min: 0.2, max: 2.0, unit: 'm' },
      mass: { min: 20, max: 200, unit: 'g' },
      startAngle: { min: 5, max: 80, unit: '°' },
    },
    dimensions: { width: 180, height: 220 },
    connectionPoints: [
      { id: 'pivot', label: 'Clamp Pivot', dx: 90, dy: 24 },
      { id: 'bob_center', label: 'Bob Center of Mass', dx: 90, dy: 165 },
    ],
    movable: true,
    interactive: true,
    animatable: true,
    labels: ['Retort Stand', 'Split Cork Pivot', 'Length L', 'Bob (m)', 'Angle θ'],
    scientificConstraints: [
      'Measure L from point of suspension to center of mass of bob.',
      'Small-angle SHM approximation T = 2π√(L/g) holds accurately for θ ≤ 15°; nonlinear model required above 15°.',
    ],
    accessibilityDescription: 'Retort stand clamping a string and spherical pendulum bob swinging about a fixed pivot.',
    version: '1.0.0',
  },
  {
    id: 'phys_hooke_spring',
    name: 'Helical Spring & Slotted Masses',
    subject: 'Physics',
    category: 'Mechanics & Elasticity',
    topics: ["Hooke's Law", 'Elasticity', 'Force & Extension'],
    supportedEngine: 'sim_2d',
    configurations: {
      springConstant: { min: 5, max: 50, unit: 'N/m' },
      loadMass: { min: 0, max: 500, unit: 'g' },
    },
    dimensions: { width: 160, height: 210 },
    connectionPoints: [
      { id: 'top_hook', label: 'Upper Support', dx: 80, dy: 20 },
      { id: 'load_hook', label: 'Mass Hanger', dx: 80, dy: 150 },
    ],
    movable: true,
    interactive: true,
    animatable: true,
    labels: ['Retort Clamp', 'Helical Spring', 'Pointer', 'Metre Rule', 'Slotted Masses'],
    scientificConstraints: ['F = k × e within elastic limit; avoid parallax error when reading pointer on metre rule.'],
    accessibilityDescription: 'Vertical helical spring suspended from a retort stand with slotted masses and a metre rule.',
    version: '1.0.0',
  },
  {
    id: 'phys_dc_circuit',
    name: 'DC Electric Circuit (Cell, Switch, Resistor, Meters)',
    subject: 'Physics',
    category: 'Electricity & Magnetism',
    topics: ["Ohm's Law", 'Series & Parallel Circuits', 'Internal Resistance'],
    supportedEngine: 'asset_canvas',
    configurations: {
      emf: { min: 1.5, max: 12, unit: 'V' },
      resistance: { min: 1, max: 100, unit: 'Ω' },
    },
    dimensions: { width: 320, height: 210 },
    connectionPoints: [
      { id: 'pos_term', label: 'Positive Terminal (+)', dx: 60, dy: 90 },
      { id: 'neg_term', label: 'Negative Terminal (-)', dx: 60, dy: 130 },
    ],
    movable: false,
    interactive: true,
    animatable: true,
    labels: ['Battery (EMF)', 'Switch', 'Ammeter (Series)', 'Resistor R', 'Voltmeter (Parallel)'],
    scientificConstraints: ['Ammeter must be connected in series; voltmeter must be connected in parallel across the component.'],
    accessibilityDescription: 'Standard GCE DC circuit diagram showing battery, switch, series ammeter, resistor, and parallel voltmeter.',
    version: '1.0.0',
  },
  {
    id: 'phys_optics_bench',
    name: 'Optical Ray Box, Convex Lens & Screen',
    subject: 'Physics',
    category: 'Optics & Light',
    topics: ['Refraction', "Snell's Law", 'Focal Length of Convex Lens'],
    supportedEngine: 'sim_2d',
    configurations: {
      focalLength: { min: 10, max: 30, unit: 'cm' },
      objectDistance: { min: 15, max: 60, unit: 'cm' },
    },
    dimensions: { width: 340, height: 200 },
    connectionPoints: [
      { id: 'optical_center', label: 'Optical Center O', dx: 170, dy: 100 },
    ],
    movable: true,
    interactive: true,
    animatable: false,
    labels: ['Illuminated Object', 'Convex Lens', 'Principal Axis', 'Focal Point F', 'Screen'],
    scientificConstraints: ['1/f = 1/u + 1/v using real-is-positive sign convention.'],
    accessibilityDescription: 'Optical bench arrangement with illuminated object, converging lens, principal axis, and image screen.',
    version: '1.0.0',
  },

  // ==================== CHEMISTRY ====================
  {
    id: 'chem_titration_setup',
    name: 'Acid-Base Titration Apparatus (Burette & Conical Flask)',
    subject: 'Chemistry',
    category: 'Volumetric Analysis',
    topics: ['Titration', 'Acids & Bases', 'Stoichiometry', 'Molarity'],
    supportedEngine: 'asset_canvas',
    configurations: {
      titrantVolume: { min: 0, max: 50, unit: 'cm³' },
      indicator: ['Phenolphthalein', 'Methyl Orange', 'Bromothymol Blue'],
    },
    dimensions: { width: 320, height: 220 },
    connectionPoints: [
      { id: 'burette_tip', label: 'Burette Tap / Nozzle', dx: 170, dy: 118 },
      { id: 'flask_mouth', label: 'Conical Flask Neck', dx: 170, dy: 132 },
    ],
    movable: false,
    interactive: true,
    animatable: true,
    labels: ['Retort Stand', '50 cm³ Burette', 'Titrant', 'Tap', 'Conical Flask', 'Analyte + Indicator', 'White Tile'],
    scientificConstraints: [
      'Read bottom of meniscus at eye level to ±0.05 cm³.',
      'Place white tile beneath conical flask to detect faint permanent end-point color change.',
    ],
    accessibilityDescription: 'Vertical graduated burette clamped above a conical flask resting on a white tile for titration.',
    version: '1.0.0',
  },
  {
    id: 'chem_filtration_setup',
    name: 'Gravity Filtration Apparatus',
    subject: 'Chemistry',
    category: 'Separation Techniques',
    topics: ['Filtration', 'Mixtures & Separation', 'Purification'],
    supportedEngine: 'asset_canvas',
    configurations: {
      mixtureType: ['Sand + Water', 'Chalk + Water', 'Precipitate Separation'],
    },
    dimensions: { width: 320, height: 210 },
    connectionPoints: [
      { id: 'funnel_stem', label: 'Funnel Stem', dx: 160, dy: 115 },
    ],
    movable: false,
    interactive: false,
    animatable: false,
    labels: ['Filter Paper', 'Residue', 'Filter Funnel', 'Conical Flask / Beaker', 'Clear Filtrate'],
    scientificConstraints: ['Separates insoluble solid (residue) from liquid (filtrate).'],
    accessibilityDescription: 'Glass filter funnel lined with folded filter paper resting over a beaker collecting clear filtrate.',
    version: '1.0.0',
  },
  {
    id: 'chem_distillation_setup',
    name: 'Simple Distillation Apparatus',
    subject: 'Chemistry',
    category: 'Separation Techniques',
    topics: ['Simple Distillation', 'Fractional Distillation', 'Boiling Points'],
    supportedEngine: 'asset_canvas',
    configurations: {
      heatSource: ['Bunsen Burner', 'Heating Mantle'],
    },
    dimensions: { width: 340, height: 220 },
    connectionPoints: [
      { id: 'thermometer_bulb', label: 'Side-arm Level', dx: 105, dy: 58 },
      { id: 'condenser_in', label: 'Cold Water In (Bottom)', dx: 235, dy: 122 },
    ],
    movable: false,
    interactive: false,
    animatable: true,
    labels: ['Thermometer', 'Distillation Flask', 'Bunsen Burner', 'Liebig Condenser', 'Cold Water In/Out', 'Distillate'],
    scientificConstraints: ['Cold water must enter at the lower inlet and exit at the upper outlet for efficient counter-current cooling.'],
    accessibilityDescription: 'Distillation flask heated by Bunsen burner connected to a sloped Liebig condenser and receiving flask.',
    version: '1.0.0',
  },

  // ==================== BIOLOGY ====================
  {
    id: 'bio_microscope',
    name: 'Compound Light Microscope',
    subject: 'Biology',
    category: 'Microscopy & Cell Biology',
    topics: ['Microscopy', 'Plant & Animal Cells', 'Magnification'],
    supportedEngine: 'asset_canvas',
    configurations: {
      eyepiece: ['×10'],
      objective: ['×4', '×10', '×40'],
    },
    dimensions: { width: 320, height: 220 },
    connectionPoints: [{ id: 'stage_slide', label: 'Specimen Slide on Stage', dx: 160, dy: 132 }],
    movable: false,
    interactive: true,
    animatable: false,
    labels: ['Eyepiece Lens', 'Coarse & Fine Focus', 'Objective Lenses', 'Stage & Clips', 'Slide + Coverslip', 'Light Source'],
    scientificConstraints: ['Total Magnification = Eyepiece × Objective; always start focusing on lowest power objective.'],
    accessibilityDescription: 'Compound light microscope showing eyepiece, tube, revolving nosepiece, stage with slide, focus knobs, and light source.',
    version: '1.0.0',
  },
  {
    id: 'bio_food_tests',
    name: 'Biochemical Food Test Rack (Starch, Reducing Sugar, Protein, Lipid)',
    subject: 'Biology',
    category: 'Nutrition & Biochemistry',
    topics: ['Food Tests', 'Benedict Test', 'Biuret Test', 'Iodine Test'],
    supportedEngine: 'asset_canvas',
    configurations: {
      testType: ['Iodine (Starch)', "Benedict's (Reducing Sugar)", 'Biuret (Protein)', 'Emulsion (Lipids)'],
    },
    dimensions: { width: 340, height: 210 },
    connectionPoints: [],
    movable: false,
    interactive: true,
    animatable: false,
    labels: ['Test Tube Rack', 'Iodine → Blue-Black', "Benedict's + Heat → Brick-Red", 'Biuret → Violet/Purple', 'Ethanol → Cloudy Emulsion'],
    scientificConstraints: ["Benedict's test requires heating in a boiling water bath for 2–5 minutes."],
    accessibilityDescription: 'Four labelled test tubes in a laboratory rack displaying positive color results for standard GCE food tests.',
    version: '1.0.0',
  },

  // ==================== ICT / COMPUTER SCIENCE ====================
  {
    id: 'ict_logic_circuit',
    name: 'Digital Logic Gates & Truth Table Bench',
    subject: 'ICT / Computer Science',
    category: 'Boolean Logic',
    topics: ['Logic Gates', 'Boolean Algebra', 'Truth Tables'],
    supportedEngine: 'asset_canvas',
    configurations: {
      gate: ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR'],
    },
    dimensions: { width: 320, height: 200 },
    connectionPoints: [],
    movable: false,
    interactive: true,
    animatable: false,
    labels: ['Input A', 'Input B', 'Logic Gate', 'Output Q', 'Truth Table'],
    scientificConstraints: ['Output Q follows strict Boolean truth table for binary inputs 0 and 1.'],
    accessibilityDescription: 'Interactive digital logic gate diagram with inputs A and B and output Q.',
    version: '1.0.0',
  },

  // ==================== FOOD & NUTRITION ====================
  {
    id: 'fn_balanced_plate',
    name: 'Food Groups & Balanced Meal Composition Lab',
    subject: 'Food & Nutrition',
    category: 'Meal Planning & Dietetics',
    topics: ['Food Groups', 'Balanced Diet', 'Food Preparation & Safety'],
    supportedEngine: 'asset_canvas',
    configurations: {
      dietFocus: ['Balanced Adolescent Diet', 'High-Protein Recovery', 'Low-Glycemic Meal'],
    },
    dimensions: { width: 320, height: 210 },
    connectionPoints: [],
    movable: false,
    interactive: false,
    animatable: false,
    labels: ['Carbohydrates (Energy)', 'Proteins (Growth/Repair)', 'Vitamins & Minerals', 'Healthy Fats', 'Water & Fibre'],
    scientificConstraints: ['Follow hygienic food-handling separation between raw and cooked ingredients.'],
    accessibilityDescription: 'Structured nutritional breakdown diagram showing proportional food groups and kitchen hygiene reminders.',
    version: '1.0.0',
  },
];

export function findAssetsByQuery(query: string, subject?: string): ScientificAssetMetadata[] {
  const q = query.toLowerCase();
  const scored = SCIENTIFIC_ASSET_CATALOGUE.map((asset) => {
    let score = 0;
    if (subject && asset.subject.toLowerCase().includes(subject.toLowerCase())) score += 2;
    if (asset.name.toLowerCase().includes(q)) score += 6;
    for (const t of asset.topics) {
      if (q.includes(t.toLowerCase()) || t.toLowerCase().includes(q)) score += 5;
    }
    for (const lbl of asset.labels) {
      if (q.includes(lbl.toLowerCase())) score += 2;
    }
    if (q.includes('pendulum') && asset.id === 'phys_pendulum_assembly') score += 10;
    if ((q.includes('titrat') || q.includes('burette')) && asset.id === 'chem_titration_setup') score += 10;
    if ((q.includes('filter') || q.includes('filtrat')) && asset.id === 'chem_filtration_setup') score += 10;
    if (q.includes('distill') && asset.id === 'chem_distillation_setup') score += 10;
    if ((q.includes('spring') || q.includes('hooke')) && asset.id === 'phys_hooke_spring') score += 10;
    if ((q.includes('circuit') || q.includes('ohm') || q.includes('resistor')) && asset.id === 'phys_dc_circuit') score += 10;
    if ((q.includes('lens') || q.includes('refract') || q.includes('snell')) && asset.id === 'phys_optics_bench') score += 10;
    if ((q.includes('microscop') || q.includes('cell') || q.includes('slide')) && asset.id === 'bio_microscope') score += 10;
    if ((q.includes('food test') || q.includes('benedict') || q.includes('biuret') || q.includes('starch')) && asset.id === 'bio_food_tests') score += 10;
    if ((q.includes('logic') || q.includes('gate') || q.includes('boolean')) && asset.id === 'ict_logic_circuit') score += 10;
    return { asset, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((x) => x.asset);
}

/**
 * Deterministic Asset-Based Scene Composer (Engine A).
 * Produces accurate, aligned, labelled vector apparatus scenes without arbitrary AI coordinates.
 */
export function composeAssetScene(assetId: string): ChatWidgetSpec {
  if (assetId === 'chem_titration_setup') {
    const primitives: DiagramPrimitive[] = [
      // Retort Stand Base & Rod
      { kind: 'rect', x: 56, y: 190, w: 120, h: 10, color: '#334155', fill: '#475569', strokeWidth: 2 },
      { kind: 'line', x1: 80, y1: 24, x2: 80, y2: 190, color: '#334155', strokeWidth: 4 },
      // Clamp Arm
      { kind: 'line', x1: 80, y1: 68, x2: 162, y2: 68, color: '#475569', strokeWidth: 3 },
      // Burette Tube + Liquid
      { kind: 'rect', x: 162, y: 20, w: 16, h: 92, color: '#0284C7', fill: 'rgba(186,230,253,0.45)', strokeWidth: 2 },
      { kind: 'rect', x: 164, y: 42, w: 12, h: 68, color: 'none', fill: 'rgba(56,189,248,0.55)' },
      // Tap
      { kind: 'line', x1: 156, y1: 104, x2: 184, y2: 104, color: '#DC2626', strokeWidth: 3.5 },
      { kind: 'line', x1: 170, y1: 112, x2: 170, y2: 125, color: '#0284C7', strokeWidth: 2 },
      // Falling Drop
      { kind: 'circle', cx: 170, cy: 132, r: 3, color: '#0284C7', fill: '#38BDF8' },
      // Conical Flask (Trapezoid via lines + liquid)
      { kind: 'rect', x: 158, y: 138, w: 24, h: 16, color: '#334155', fill: 'rgba(241,245,249,0.5)', strokeWidth: 2 },
      { kind: 'polygon', points: '158,154 182,154 202,188 138,188', color: '#334155', fill: 'rgba(244,114,182,0.28)', strokeWidth: 2 },
      // White Tile
      { kind: 'rect', x: 126, y: 188, w: 88, h: 8, color: '#94A3B8', fill: '#FFFFFF', strokeWidth: 1.5 },
      // Labels
      { kind: 'text', x: 244, y: 42, content: '50 cm³ Burette (Titrant)', color: '#0369A1', fontSize: 10 },
      { kind: 'text', x: 244, y: 104, content: 'Burette Tap', color: '#DC2626', fontSize: 9.5 },
      { kind: 'text', x: 256, y: 168, content: 'Conical Flask + Indicator', color: '#9D174D', fontSize: 9.5 },
      { kind: 'text', x: 248, y: 196, content: 'White Tile (End-point)', color: '#475569', fontSize: 9.5 },
      { kind: 'text', x: 42, y: 104, content: 'Retort', color: '#334155', fontSize: 9.5 },
    ];
    return {
      type: 'canvas_diagram',
      title: 'Acid-Base Titration Setup (Engine A — Verified Apparatus)',
      caption: 'Read the bottom of the meniscus at eye level and swirl the conical flask gently over the white tile.',
      primitives,
    };
  }

  if (assetId === 'chem_filtration_setup') {
    const primitives: DiagramPrimitive[] = [
      // Funnel cone
      { kind: 'polygon', points: '126,38 214,38 176,102 164,102', color: '#0284C7', fill: 'rgba(224,242,254,0.5)', strokeWidth: 2 },
      // Filter Paper & Residue
      { kind: 'polygon', points: '134,42 206,42 170,94', color: '#94A3B8', fill: 'rgba(255,255,255,0.85)', strokeWidth: 1.5, dashed: true },
      { kind: 'polygon', points: '150,64 190,64 170,92', color: '#B45309', fill: 'rgba(217,119,6,0.45)', strokeWidth: 1.5 },
      // Stem
      { kind: 'line', x1: 170, y1: 102, x2: 170, y2: 132, color: '#0284C7', strokeWidth: 3 },
      // Drops
      { kind: 'circle', cx: 170, cy: 142, r: 3, color: '#0284C7', fill: '#38BDF8' },
      // Receiving Beaker
      { kind: 'rect', x: 132, y: 128, w: 76, h: 66, color: '#334155', fill: 'rgba(241,245,249,0.2)', strokeWidth: 2.2 },
      { kind: 'rect', x: 134, y: 162, w: 72, h: 30, color: 'none', fill: 'rgba(56,189,248,0.35)' },
      // Labels
      { kind: 'text', x: 262, y: 46, content: 'Filter Paper & Funnel', color: '#0369A1', fontSize: 10 },
      { kind: 'text', x: 256, y: 78, content: 'Insoluble Residue', color: '#B45309', fontSize: 10 },
      { kind: 'text', x: 260, y: 176, content: 'Clear Filtrate', color: '#0284C7', fontSize: 10 },
    ];
    return {
      type: 'canvas_diagram',
      title: 'Gravity Filtration Apparatus (Engine A)',
      caption: 'Insoluble solid stays trapped as residue on the filter paper; pure liquid passes through as filtrate.',
      primitives,
    };
  }

  if (assetId === 'bio_food_tests') {
    const primitives: DiagramPrimitive[] = [
      // Rack base
      { kind: 'rect', x: 34, y: 168, w: 272, h: 12, color: '#78350F', fill: '#B45309', strokeWidth: 2 },
      // 4 Test Tubes
      { kind: 'rect', x: 56, y: 52, w: 28, h: 116, color: '#334155', fill: 'rgba(241,245,249,0.4)', strokeWidth: 2 },
      { kind: 'rect', x: 58, y: 112, w: 24, h: 54, color: 'none', fill: '#1E1B4B' }, // Blue-black
      { kind: 'rect', x: 124, y: 52, w: 28, h: 116, color: '#334155', fill: 'rgba(241,245,249,0.4)', strokeWidth: 2 },
      { kind: 'rect', x: 126, y: 112, w: 24, h: 54, color: 'none', fill: '#DC2626' }, // Brick-red
      { kind: 'rect', x: 192, y: 52, w: 28, h: 116, color: '#334155', fill: 'rgba(241,245,249,0.4)', strokeWidth: 2 },
      { kind: 'rect', x: 194, y: 112, w: 24, h: 54, color: 'none', fill: '#7C3AED' }, // Violet
      { kind: 'rect', x: 260, y: 52, w: 28, h: 116, color: '#334155', fill: 'rgba(241,245,249,0.4)', strokeWidth: 2 },
      { kind: 'rect', x: 262, y: 112, w: 24, h: 54, color: 'none', fill: '#E2E8F0' }, // Cloudy emulsion
      // Labels
      { kind: 'text', x: 70, y: 36, content: 'Starch', color: '#1E1B4B', fontSize: 10 },
      { kind: 'text', x: 70, y: 194, content: 'Blue-Black', color: '#1E1B4B', fontSize: 9 },
      { kind: 'text', x: 138, y: 36, content: 'Sugar', color: '#DC2626', fontSize: 10 },
      { kind: 'text', x: 138, y: 194, content: 'Brick-Red', color: '#DC2626', fontSize: 9 },
      { kind: 'text', x: 206, y: 36, content: 'Protein', color: '#7C3AED', fontSize: 10 },
      { kind: 'text', x: 206, y: 194, content: 'Purple', color: '#7C3AED', fontSize: 9 },
      { kind: 'text', x: 274, y: 36, content: 'Lipids', color: '#475569', fontSize: 10 },
      { kind: 'text', x: 274, y: 194, content: 'Cloudy', color: '#475569', fontSize: 9 },
    ];
    return {
      type: 'canvas_diagram',
      title: 'Standard GCE Biochemical Food Tests (Engine A)',
      caption: 'Positive observations for Iodine (Starch), Benedict’s + Heat (Reducing Sugars), Biuret (Protein), and Ethanol Emulsion (Lipids).',
      primitives,
    };
  }

  if (assetId === 'bio_microscope') {
    const primitives: DiagramPrimitive[] = [
      { kind: 'rect', x: 96, y: 186, w: 148, h: 12, color: '#1E293B', fill: '#334155', strokeWidth: 2 },
      { kind: 'rect', x: 184, y: 66, w: 18, h: 120, color: '#1E293B', fill: '#475569', strokeWidth: 2 },
      { kind: 'rect', x: 122, y: 30, w: 22, h: 72, color: '#0F172A', fill: '#64748B', strokeWidth: 2 },
      { kind: 'line', x1: 144, y1: 66, x2: 184, y2: 78, color: '#334155', strokeWidth: 4 },
      { kind: 'rect', x: 102, y: 130, w: 72, h: 8, color: '#0F172A', fill: '#1E293B', strokeWidth: 2 },
      { kind: 'rect', x: 118, y: 124, w: 40, h: 5, color: '#0284C7', fill: '#BAE6FD', strokeWidth: 1.5 },
      { kind: 'circle', cx: 193, cy: 110, r: 10, color: '#0F172A', fill: '#94A3B8', strokeWidth: 2 },
      { kind: 'circle', cx: 136, cy: 168, r: 10, color: '#D97706', fill: '#FDE047', strokeWidth: 2 },
      { kind: 'text', x: 74, y: 38, content: 'Eyepiece (×10)', color: '#1E293B', fontSize: 9.5 },
      { kind: 'text', x: 64, y: 102, content: 'Objective Lens', color: '#0369A1', fontSize: 9.5 },
      { kind: 'text', x: 60, y: 134, content: 'Stage & Slide', color: '#0284C7', fontSize: 9.5 },
      { kind: 'text', x: 254, y: 110, content: 'Focus Knobs', color: '#475569', fontSize: 9.5 },
      { kind: 'text', x: 72, y: 172, content: 'Light Source', color: '#B45309', fontSize: 9.5 },
    ];
    return {
      type: 'canvas_diagram',
      title: 'Compound Light Microscope (Engine A)',
      caption: 'Always begin with the lowest power objective lens and use the fine adjustment knob on high power.',
      primitives,
    };
  }

  // Default verified DC circuit using Universal Scene Graph (Engine A)
  return {
    type: 'scene_graph',
    title: "Ohm's Law DC Practical Circuit (Engine A — Verified Apparatus)",
    nodes: [
      { id: 'bat', symbol: 'battery', col: 2, row: 4, label: '6V Cell', color: '#334155' },
      { id: 'sw', symbol: 'switch_closed', col: 5, row: 2, label: 'Switch', color: '#16A34A' },
      { id: 'amp', symbol: 'ammeter', col: 8, row: 2, label: 'Ammeter (A)', color: '#16A34A' },
      { id: 'res', symbol: 'resistor', col: 10, row: 4, label: 'Resistor R', color: '#7C3AED' },
      { id: 'volt', symbol: 'voltmeter', col: 6, row: 6, label: 'Voltmeter (V)', color: '#0284C7' },
    ],
    edges: [
      { from: 'bat', to: 'sw', style: 'wire', color: '#16A34A', animate: true, label: 'I' },
      { from: 'sw', to: 'amp', style: 'wire', color: '#16A34A', animate: true },
      { from: 'amp', to: 'res', style: 'wire', color: '#16A34A', animate: true },
      { from: 'res', to: 'bat', style: 'wire', color: '#334155' },
      { from: 'volt', to: 'res', style: 'wire', color: '#0284C7' },
    ],
  };
}
