export type Gender = 'male' | 'female' | 'unknown';
/** How the other characters' lines are recorded: AI voices (Inworld) or the user's own voice. */
export type RecordingMode = 'ai' | 'own';
/**
 * How the scene is rehearsed. tap: the app waits for a tap after each of the actor's lines.
 * loop_both: every line is played, the actor's too, again and again (hands free).
 * loop_other: only the other characters are played; the actor's lines are a silence of their length.
 */
export type PlayMode = 'tap' | 'loop_both' | 'loop_other';
export const PLAY_MODES: PlayMode[] = ['tap', 'loop_both', 'loop_other'];

export interface Character {
  id: string;
  name: string;
  gender: Gender;
  description: string;
  voice_id: string;
}

export interface Line {
  id: string;
  idx: number;
  character_id: string;
  text: string;
  spoken_text: string;
  /** the actor's own note for a line of their character ("פעולה"); shown before the line in brackets */
  action: string;
  has_audio: boolean;
  /** audio exists and matches the current text + voice */
  fresh: boolean;
  /** who made the recording: an AI voice or the user's own microphone */
  source: RecordingMode | null;
  hash: string;
  timings: number[][] | null;
}

export interface Script {
  id: string;
  title: string;
  author: string;
  language: 'he' | 'en';
  my_character_id: string | null;
  recording_mode: RecordingMode;
  play_mode: PlayMode;
  last_line_idx: number;
  original_name: string | null;
  characters: Character[];
  lines: Line[];
}

export interface ScriptSummary {
  id: string;
  title: string;
  author: string;
  my_name: string | null;
  line_count: number;
}

/** Editable form of a script (wizard + settings). `key` is a client-side handle. */
export interface DraftCharacter {
  key: string;
  id?: string;
  name: string;
  gender: Gender;
  description: string;
  voice_id: string;
}
export interface DraftLine {
  key: string;
  id?: string;
  speaker: string; // DraftCharacter.key
  text: string;
  spoken_text: string;
  /** only for the user's own lines; at most MAX_ACTION characters */
  action?: string;
}
export interface Draft {
  title: string;
  author: string;
  language: 'he' | 'en';
  characters: DraftCharacter[];
  lines: DraftLine[];
  my: string; // DraftCharacter.key
  recording_mode?: RecordingMode;
  play_mode?: PlayMode;
}

export interface Voice {
  id: string;
  name: string;
  gender: Gender;
  lang: string;
  description: string;
}
