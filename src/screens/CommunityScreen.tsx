import { Globe, WifiOff } from 'lucide-react';
import { ComingSoonBadge } from '@/components/ComingSoonBadge';
import { useUiStore } from '@/store/uiStore';

export function CommunityScreen() {
  const isOnline = useUiStore((s) => s.isOnline);

  return (
    <div className="flex h-full items-center justify-center bg-[var(--dl-bg-app)] p-8">
      <div className="max-w-lg rounded-2xl border border-[var(--dl-border)] bg-[var(--dl-bg-surface)] p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/12">
            <Globe className="h-5 w-5 text-blue-500" />
          </div>
          <ComingSoonBadge label="Coming soon — Phase 7" />
        </div>
        <h1 className="text-lg font-semibold tracking-tight text-[var(--dl-text)]">Community</h1>
        {!isOnline && (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-amber-500/12 px-3 py-2 text-xs text-amber-500">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>You are currently offline. Community browsing and cloud sharing require an internet connection.</span>
          </div>
        )}
        <p className="mt-3 text-xs leading-relaxed text-[var(--dl-text-secondary)]">
          Optional Supabase-powered community hub where creators publish editable designs, templates,
          and token sets. Nothing is uploaded unless you sign in and publish explicitly.
        </p>
        <ul className="mt-4 space-y-1.5 text-xs text-[var(--dl-text-secondary)]">
          <li>• Browse, search, like, follow creators, and comment</li>
          <li>• Remix creates an editable local copy and credits the original creator</li>
          <li>• Report, block users, and basic moderation queue</li>
          <li>• Strict Row Level Security (RLS) so users only mutate their own content</li>
        </ul>
      </div>
    </div>
  );
}
