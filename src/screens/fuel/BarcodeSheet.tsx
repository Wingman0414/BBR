import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sheet } from '../../components/Sheet';
import { isBarcode, lookupBarcode } from '../../data/off';
import type { Food } from '../../domain/nutrition';

interface Props {
  open: boolean;
  /** Query string for "create food" (meal and day), without the barcode. */
  createQuery: string;
  onClose: () => void;
  onFound: (food: Food) => void;
}

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

const MESSAGES: Record<string, string> = {
  'not-found': "Open Food Facts doesn't have this product yet. Create it from the label and BBR will remember the barcode.",
  incomplete: 'Open Food Facts has this product but not its calories and macros. Create it from the label instead.',
  offline: "You're offline, so only foods you saved with a barcode can be found. Create it from the label, or try again with signal.",
  error: "Couldn't reach Open Food Facts. Try again, or create the food from its label.",
};

/** FD-03 barcode: camera scan where the browser allows it, or a typed code. */
export function BarcodeSheet({ open, createQuery, onClose, onFound }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<string>('');
  const [camera, setCamera] = useState<'starting' | 'on' | 'off'>('off');
  const busy = useRef(false);

  const lookup = async (raw: string) => {
    const c = raw.trim();
    if (!isBarcode(c)) {
      setStatus('A barcode is 8 to 14 digits.');
      return;
    }
    if (busy.current) return;
    busy.current = true;
    setCode(c);
    setStatus('Looking up…');
    const r = await lookupBarcode(c);
    busy.current = false;
    if (r.status === 'found') {
      setStatus('');
      onFound(r.food);
    } else setStatus(r.status);
  };

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let stopZxing: (() => void) | null = null;
    let timer = 0;
    let cancelled = false;
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia || !video.current) return;
      setCamera('starting');
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (cancelled || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        setCamera('on');
        const Native = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
        if (Native) {
          const det = new Native({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
          const tick = async () => {
            if (cancelled || !video.current) return;
            const found = await det.detect(video.current).catch(() => []);
            if (found[0]?.rawValue) void lookup(found[0].rawValue);
            else timer = window.setTimeout(tick, 250);
          };
          void tick();
        } else {
          // iPhone Safari and Firefox have no built-in detector; load the open-source one on demand.
          const { BrowserMultiFormatReader } = await import('@zxing/browser');
          if (cancelled || !video.current) return;
          const reader = new BrowserMultiFormatReader();
          const controls = await reader.decodeFromVideoElement(video.current, (result) => {
            if (result) void lookup(result.getText());
          });
          stopZxing = () => controls.stop();
        }
      } catch {
        if (!cancelled) setCamera('off');
      }
    };
    void start();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      stopZxing?.();
      stream?.getTracks().forEach((t) => t.stop());
      setCamera('off');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const close = () => {
    setStatus('');
    setCode('');
    onClose();
  };
  const problem = MESSAGES[status];

  return (
    <Sheet open={open} title="Scan barcode" onClose={close}>
      <div className="scan-box">
        <video ref={video} muted playsInline aria-label="Camera view for scanning" />
        {camera !== 'on' && <p className="small muted scan-note">{camera === 'starting' ? 'Starting camera…' : 'Camera not available. Allow camera access, or type the code below.'}</p>}
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          void lookup(code);
        }}
      >
        <input className="input spacer" inputMode="numeric" aria-label="Barcode number" placeholder="Or type the barcode" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        <button type="submit" className="btn">Look up</button>
      </form>
      <div role="status" aria-live="polite" className="small">
        {problem ? (
          <div className="stack">
            <span>{problem}</span>
            <Link className="btn btn-ghost" to={`/fuel/foods/new?${createQuery}&barcode=${code}`}>Create from label</Link>
          </div>
        ) : (
          status
        )}
      </div>
      <p className="xsmall muted">Product data from Open Food Facts (ODbL), a free database anyone can edit. Check it against the label.</p>
    </Sheet>
  );
}
