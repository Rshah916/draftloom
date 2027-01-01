import type {
  CaseStudyRecord,
  InterviewRecord,
  ResearchInsightRecord,
  WorkspaceFrameOption
} from '@/types/research';

function esc(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function buildCaseStudyHtml(input: {
  caseStudy: Pick<CaseStudyRecord, 'title' | 'subtitle' | 'sections' | 'themePreset'>;
  interviews: InterviewRecord[];
  insights: ResearchInsightRecord[];
  frames: WorkspaceFrameOption[];
}): string {
  const { caseStudy, interviews, insights, frames } = input;
  const dark = caseStudy.themePreset === 'studio-dark';
  const bg = dark ? '#0F1115' : '#FFFFFF';
  const fg = dark ? '#F1F5F9' : '#0F172A';
  const muted = dark ? '#94A3B8' : '#475569';
  const card = dark ? '#181C24' : '#F8FAFC';

  const pickedInterviews = interviews.filter((i) => caseStudy.sections.interviewIds.includes(i.id));
  const pickedInsights = insights.filter((i) => caseStudy.sections.insightIds.includes(i.id));
  const pickedFrames = frames.filter((f) => caseStudy.sections.frameIds.includes(f.frameId));

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${esc(caseStudy.title)}</title>
<style>
  @page { size: A4 portrait; margin: 16mm; }
  body { margin: 0; font-family: Inter, -apple-system, sans-serif; background: ${bg}; color: ${fg}; line-height: 1.55; }
  h1 { font-size: 28px; margin: 0 0 6px 0; }
  h2 { font-size: 16px; text-transform: uppercase; letter-spacing: 0.06em; color: ${muted}; margin: 28px 0 10px 0; }
  p { margin: 0 0 12px 0; font-size: 13px; }
  .subtitle { font-size: 15px; color: ${muted}; margin-bottom: 24px; }
  .card { background: ${card}; border-radius: 10px; padding: 14px 16px; margin-bottom: 10px; page-break-inside: avoid; }
  .badge { display: inline-block; font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 99px; background: #2563EB20; color: #2563EB; margin-right: 6px; }
  .warn { background: #F59E0B22; color: #B45309; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
</style>
</head>
<body>
  <header>
    <h1>${esc(caseStudy.title)}</h1>
    <div class="subtitle">${esc(caseStudy.subtitle || 'UX Research & Product Design Case Study')}</div>
  </header>

  <section>
    <h2>01. Problem & Context</h2>
    <div class="card"><p>${esc(caseStudy.sections.problem || 'Describe the core user problem and product goals.')}</p></div>
  </section>

  <section>
    <h2>02. Process</h2>
    <div class="card"><p>${esc(caseStudy.sections.process || 'Outline research, synthesis, wireframing, and validation steps.')}</p></div>
  </section>

  ${
    pickedInterviews.length > 0
      ? `<section>
    <h2>03. Research Interviews (${pickedInterviews.length})</h2>
    ${pickedInterviews
      .map(
        (intv) => `<div class="card">
      <strong>${esc(intv.participantAlias)}</strong>
      <p style="color:${muted}; margin-top:4px">${esc(intv.summary || intv.notesMarkdown.slice(0, 260))}</p>
    </div>`
      )
      .join('')}
  </section>`
      : ''
  }

  ${
    pickedInsights.length > 0
      ? `<section>
    <h2>04. Key Insights (${pickedInsights.length})</h2>
    ${pickedInsights
      .map(
        (ins) => `<div class="card">
      <div>
        <span class="badge">${esc(ins.severity.toUpperCase())}</span>
        ${ins.isAiAssumption ? '<span class="badge warn">AI ASSUMPTION — VERIFY</span>' : ''}
        <strong>${esc(ins.title)}</strong>
      </div>
      <p style="color:${muted}; margin-top:6px">${esc(ins.body)}</p>
    </div>`
      )
      .join('')}
  </section>`
      : ''
  }

  ${
    pickedFrames.length > 0
      ? `<section>
    <h2>05. Wireframes & Final Screens (${pickedFrames.length})</h2>
    <div class="grid">
      ${pickedFrames
        .map(
          (fr) => `<div class="card">
        <strong>${esc(fr.frameName)}</strong>
        <div style="font-size:11px; color:${muted}; margin-top:4px">${esc(fr.fileTitle)} • ${Math.round(fr.width)}×${Math.round(fr.height)}px</div>
      </div>`
        )
        .join('')}
    </div>
  </section>`
      : ''
  }

  <section>
    <h2>06. Outcomes & Next Steps</h2>
    <div class="card"><p>${esc(caseStudy.sections.outcomes || 'Summarize measurable impact, learnings, and next iteration.')}</p></div>
  </section>
</body>
</html>`;
}
