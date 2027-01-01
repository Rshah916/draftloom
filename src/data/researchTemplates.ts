import type { WhiteboardStickyNode } from '@/types/research';

export interface ResearchTemplateDef {
  id: string;
  label: string;
  description: string;
  buildNodes: (offsetX: number, offsetY: number) => WhiteboardStickyNode[];
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export const RESEARCH_TEMPLATES: ResearchTemplateDef[] = [
  {
    id: 'persona',
    label: 'Persona',
    description: 'Goals, frustrations, behaviors & quote',
    buildNodes: (ox, oy) => [
      { id: uid('wb'), kind: 'cluster', x: ox, y: oy, width: 760, height: 420, color: '#E2E8F0', text: 'User Persona' },
      { id: uid('wb'), kind: 'sticky', x: ox + 24, y: oy + 56, width: 210, height: 150, color: '#DBEAFE', text: 'Name & Role\nAge, context, tech comfort' },
      { id: uid('wb'), kind: 'sticky', x: ox + 24, y: oy + 228, width: 210, height: 150, color: '#EDE9FE', text: '"Quote capturing core motivation or friction"' },
      { id: uid('wb'), kind: 'sticky', x: ox + 264, y: oy + 56, width: 220, height: 150, color: '#DCFCE7', text: 'Goals\n• Accomplish task fast\n• Feel confident' },
      { id: uid('wb'), kind: 'sticky', x: ox + 512, y: oy + 56, width: 220, height: 150, color: '#FEE2E2', text: 'Frustrations\n• Unclear steps\n• Repeated data entry' },
      { id: uid('wb'), kind: 'sticky', x: ox + 264, y: oy + 228, width: 468, height: 150, color: '#FEF3C7', text: 'Behaviors & Tools\n• Uses mobile on the go\n• Checks notifications between tasks' }
    ]
  },
  {
    id: 'journey-map',
    label: 'Journey Map',
    description: 'Stages × actions, thoughts & opportunities',
    buildNodes: (ox, oy) => {
      const stages = ['Discover', 'Onboard', 'Core Task', 'Review', 'Return'];
      const out: WhiteboardStickyNode[] = [
        { id: uid('wb'), kind: 'cluster', x: ox, y: oy, width: 960, height: 480, color: '#E0E7FF', text: 'Customer Journey Map' }
      ];
      stages.forEach((s, i) => {
        const cx = ox + 24 + i * 184;
        out.push({ id: uid('wb'), kind: 'rect', x: cx, y: oy + 56, width: 168, height: 44, color: '#2563EB', text: s });
        out.push({ id: uid('wb'), kind: 'sticky', x: cx, y: oy + 116, width: 168, height: 100, color: '#FEF3C7', text: `Action: What user does during ${s.toLowerCase()}` });
        out.push({ id: uid('wb'), kind: 'sticky', x: cx, y: oy + 232, width: 168, height: 100, color: '#FEE2E2', text: 'Pain point / friction' });
        out.push({ id: uid('wb'), kind: 'sticky', x: cx, y: oy + 348, width: 168, height: 100, color: '#DCFCE7', text: 'Opportunity' });
      });
      return out;
    }
  },
  {
    id: 'empathy-map',
    label: 'Empathy Map',
    description: 'Says, Thinks, Does, Feels quadrants',
    buildNodes: (ox, oy) => [
      { id: uid('wb'), kind: 'cluster', x: ox, y: oy, width: 680, height: 460, color: '#F1F5F9', text: 'Empathy Map' },
      { id: uid('wb'), kind: 'sticky', x: ox + 24, y: oy + 56, width: 300, height: 180, color: '#DBEAFE', text: 'SAYS\nExact quotes from interviews' },
      { id: uid('wb'), kind: 'sticky', x: ox + 352, y: oy + 56, width: 300, height: 180, color: '#EDE9FE', text: 'THINKS\nBeliefs, worries, assumptions' },
      { id: uid('wb'), kind: 'sticky', x: ox + 24, y: oy + 256, width: 300, height: 180, color: '#DCFCE7', text: 'DOES\nObserved actions & workarounds' },
      { id: uid('wb'), kind: 'sticky', x: ox + 352, y: oy + 256, width: 300, height: 180, color: '#FEF3C7', text: 'FEELS\nEmotions during key moments' }
    ]
  },
  {
    id: 'competitor-analysis',
    label: 'Competitor Analysis',
    description: 'Strengths, gaps & positioning notes',
    buildNodes: (ox, oy) => [
      { id: uid('wb'), kind: 'cluster', x: ox, y: oy, width: 780, height: 380, color: '#E2E8F0', text: 'Competitor Analysis' },
      { id: uid('wb'), kind: 'sticky', x: ox + 24, y: oy + 56, width: 224, height: 290, color: '#DBEAFE', text: 'Competitor A\nStrengths:\n•\nWeaknesses:\n•\nPricing model:' },
      { id: uid('wb'), kind: 'sticky', x: ox + 276, y: oy + 56, width: 224, height: 290, color: '#FEF3C7', text: 'Competitor B\nStrengths:\n•\nWeaknesses:\n•\nPricing model:' },
      { id: uid('wb'), kind: 'sticky', x: ox + 528, y: oy + 56, width: 224, height: 290, color: '#DCFCE7', text: 'Our Opportunity\n• Gap to own\n• Key differentiator\n• Trust signals' }
    ]
  },
  {
    id: 'user-flow',
    label: 'User Flow',
    description: 'Connected step-by-step flow diagram',
    buildNodes: (ox, oy) => [
      { id: uid('wb'), kind: 'ellipse', x: ox + 20, y: oy + 80, width: 120, height: 64, color: '#DBEAFE', text: 'Entry' },
      { id: uid('wb'), kind: 'arrow', x: ox + 140, y: oy + 112, toX: ox + 200, toY: oy + 112, width: 60, height: 2, color: '#334155', text: '' },
      { id: uid('wb'), kind: 'rect', x: ox + 200, y: oy + 80, width: 150, height: 64, color: '#EDE9FE', text: 'User Action' },
      { id: uid('wb'), kind: 'arrow', x: ox + 350, y: oy + 112, toX: ox + 410, toY: oy + 112, width: 60, height: 2, color: '#334155', text: '' },
      { id: uid('wb'), kind: 'rect', x: ox + 410, y: oy + 80, width: 140, height: 64, color: '#FEF3C7', text: 'Decision?' },
      { id: uid('wb'), kind: 'arrow', x: ox + 550, y: oy + 112, toX: ox + 620, toY: oy + 56, width: 70, height: 56, color: '#059669', text: 'Yes' },
      { id: uid('wb'), kind: 'arrow', x: ox + 550, y: oy + 112, toX: ox + 620, toY: oy + 170, width: 70, height: 56, color: '#DC2626', text: 'No' },
      { id: uid('wb'), kind: 'ellipse', x: ox + 620, y: oy + 24, width: 130, height: 64, color: '#DCFCE7', text: 'Success' },
      { id: uid('wb'), kind: 'rect', x: ox + 620, y: oy + 140, width: 130, height: 64, color: '#FEE2E2', text: 'Error / Retry' }
    ]
  },
  {
    id: 'moodboard',
    label: 'Moodboard',
    description: 'Tone, color swatches & typography cues',
    buildNodes: (ox, oy) => [
      { id: uid('wb'), kind: 'cluster', x: ox, y: oy, width: 720, height: 380, color: '#F1F5F9', text: 'Visual Moodboard' },
      { id: uid('wb'), kind: 'rect', x: ox + 24, y: oy + 56, width: 120, height: 120, color: '#0F172A', text: 'Ink' },
      { id: uid('wb'), kind: 'rect', x: ox + 160, y: oy + 56, width: 120, height: 120, color: '#2563EB', text: 'Accent' },
      { id: uid('wb'), kind: 'rect', x: ox + 296, y: oy + 56, width: 120, height: 120, color: '#F5EFE6', text: 'Paper' },
      { id: uid('wb'), kind: 'sticky', x: ox + 440, y: oy + 56, width: 256, height: 120, color: '#FFFFFF', text: 'Typography\nInter — clean geometric sans\nTight headings, roomy body' },
      { id: uid('wb'), kind: 'sticky', x: ox + 24, y: oy + 200, width: 672, height: 150, color: '#EDE9FE', text: 'Tone Keywords\n• Calm & trustworthy  • Effortless density  • Crisp contrast  • Drag images here' }
    ]
  },
  {
    id: 'retrospective',
    label: 'Retrospective',
    description: 'Went well, improve, action items',
    buildNodes: (ox, oy) => [
      { id: uid('wb'), kind: 'cluster', x: ox, y: oy, width: 780, height: 380, color: '#F1F5F9', text: 'Sprint Retrospective' },
      { id: uid('wb'), kind: 'sticky', x: ox + 24, y: oy + 56, width: 224, height: 290, color: '#DCFCE7', text: 'Went Well\n• ' },
      { id: uid('wb'), kind: 'sticky', x: ox + 276, y: oy + 56, width: 224, height: 290, color: '#FEF3C7', text: 'To Improve\n• ' },
      { id: uid('wb'), kind: 'sticky', x: ox + 528, y: oy + 56, width: 224, height: 290, color: '#DBEAFE', text: 'Action Items\n• Owner + date' }
    ]
  }
];
