export interface ITrack {
  chords: string[];
  chordproBody: string;
  duration: string;
  key: string | null;
  lyrics: string;
  mode: string;
  tempo: number | null;
  timeSignature: string;
}
