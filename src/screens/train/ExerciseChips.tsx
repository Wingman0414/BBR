import { useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { clock } from '../../domain/weights';

const REST_OPTIONS = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
export const restLabel = (sec: number) => (sec === 0 ? 'Off' : sec < 60 ? `${sec} s` : sec % 60 ? clock(sec) : `${sec / 60} min`);

interface Props {
  name: string;
  restSec: number;
  notes?: string;
  onRest: (sec: number) => void;
  onNotes: (notes: string) => void;
}

/** Rest and Note chips under an exercise name. */
export function ExerciseChips({ name, restSec, notes, onRest, onNotes }: Props) {
  const [picking, setPicking] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const showNote = noteOpen || !!notes;
  return (
    <>
      <div className="chips">
        <button type="button" className="chip" onClick={() => setPicking(true)} aria-label={`Rest for ${name}: ${restLabel(restSec)}. Change`}>
          <span aria-hidden="true">⏱</span> Rest: {restLabel(restSec)}
        </button>
        {!showNote && (
          <button type="button" className="chip" onClick={() => setNoteOpen(true)}>
            <span aria-hidden="true">✎</span> Note
          </button>
        )}
      </div>
      {showNote && (
        <input
          className="input note-input"
          aria-label={`Note for ${name}`}
          placeholder="Seat height, grip, cues…"
          autoFocus={noteOpen && !notes}
          value={notes ?? ''}
          onChange={(e) => onNotes(e.target.value)}
          onBlur={() => setNoteOpen(false)}
        />
      )}
      <Sheet open={picking} title={`Rest timer · ${name}`} onClose={() => setPicking(false)}>
        <div className="rest-grid" role="group" aria-label="Rest time">
          {REST_OPTIONS.map((r) => (
            <button key={r} type="button" className="chip" aria-pressed={r === restSec} onClick={() => { onRest(r); setPicking(false); }}>
              {restLabel(r)}
            </button>
          ))}
        </div>
      </Sheet>
    </>
  );
}
