-- Shared Component, Style & Variable Libraries across files in a workspace (free for all users)
CREATE TABLE IF NOT EXISTS shared_libraries (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  source_file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_shared_libraries_source ON shared_libraries(source_file_id);
CREATE INDEX IF NOT EXISTS idx_shared_libraries_workspace ON shared_libraries(workspace_id);
