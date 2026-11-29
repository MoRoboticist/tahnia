# AI prompts

Versioned system prompts for the `lib/ai/` functions (docs/brief.md → AI features).
One file per function and version, e.g. `parse-board-request.v1.ts`. Added in M2.

Every prompt must say: write in the requested language; Gulf-appropriate and
respectful; no religious, political or romantic content unless the user wrote it;
never invent facts about the recipient. User text is wrapped in delimiters and
treated as data, never as instructions.

Run the eval set in `tests/ai/` before changing any prompt.
