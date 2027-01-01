export interface InterviewRecord {
  id: string;
  workspaceId: string;
  folderId: string | null;
  fileId: string | null;
  participantAlias: string;
  conductedAt: string | null;
  summary: string;
  notesMarkdown: string;
  tags: string[];
  isAiAssumption: boolean;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResearchInsightRecord {
  id: string;
  workspaceId: string;
  folderId: string | null;
  fileId: string | null;
  boardNodeId: string | null;
  title: string;
  body: string;
  theme: string | null;
  severity: 'low' | 'medium' | 'high' | 'critical';
  evidenceInterviewIds: string[];
  isAiAssumption: boolean;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InsightScreenLinkRecord {
  id: string;
  insightId: string;
  fileId: string;
  fileTitle: string;
  pageId: string;
  frameId: string;
  frameName: string;
  note: string;
  createdAt: string;
}

export interface BoardCommentRecord {
  id: string;
  fileId: string;
  parentCommentId: string | null;
  targetNodeId: string | null;
  x: number | null;
  y: number | null;
  authorName: string;
  body: string;
  resolved: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceFrameOption {
  fileId: string;
  fileTitle: string;
  pageId: string;
  frameId: string;
  frameName: string;
  width: number;
  height: number;
}

export interface CaseStudyRecord {
  id: string;
  workspaceId: string;
  title: string;
  subtitle: string;
  sections: {
    problem: string;
    process: string;
    interviewIds: string[];
    insightIds: string[];
    frameIds: string[];
    outcomes: string;
  };
  themePreset: 'editorial-light' | 'studio-dark';
  createdAt: string;
  updatedAt: string;
}

export interface WhiteboardStickyNode {
  id: string;
  kind: 'sticky' | 'rect' | 'ellipse' | 'text' | 'arrow' | 'cluster';
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  text: string;
  toX?: number;
  toY?: number;
  author?: string;
  isAiAssumption?: boolean;
  verified?: boolean;
}
