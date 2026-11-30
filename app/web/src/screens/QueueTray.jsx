import { useEffect, useRef, useState } from 'react';

// The circular queue as a turning serving tray, drawn with the browser's own
// 3D (no library). Each slot is a place on the rim. A new order drops a plate
// onto the slot after REAR; "Mark ready" turns the tray so the next FRONT
// comes round to the front, and the finished plate slides off. When REAR
// wraps from the last slot to slot 0, a light runs once round the rim.
// Drag the tray to look at it from another side.

// The angle nearest to prev that points the same way as target, so the tray
// and the plates always turn the short way round.
const closest = (prev, target) => target + 360 * Math.round((prev - target) / 360);

const TILT = 58;
// A different dish on each plate: dal, sambar, palya, curry.
const FOOD = ['#e8b03a', '#c9622a', '#7fa64a', '#9a5b2a'];

export default function QueueTray({ q, cap, event }) {
  const step = 360 / cap;
  const scene = useRef(null);

  // Turn the tray so the FRONT slot faces the viewer.
  const spinRef = useRef(180);
  const spin = closest(spinRef.current, 180 - q.front * step);
  useEffect(() => { spinRef.current = spin; }, [spin]);

  // Each plate remembers its angle, so a plate that moves up one slot after a
  // cancel slides the short way along the rim.
  const angles = useRef(new Map());
  const plates = Array.from({ length: q.count }, (_, k) => {
    const slot = (q.front + k) % cap;
    const token = q.slots[slot];
    const a = closest(angles.current.get(token) ?? slot * step, slot * step);
    return { token, slot, a, front: k === 0, rear: k === q.count - 1 };
  });
  useEffect(() => { angles.current = new Map(plates.map((p) => [p.token, p.a])); });

  // Plates that just left: they play their way out, then go.
  const [ghosts, setGhosts] = useState([]);
  const [comet, setComet] = useState(0);
  useEffect(() => {
    if (!event) return undefined;
    if (event.type === 'enqueue' && event.wrapped) setComet(event.id);
    if (event.type !== 'dequeue' && event.type !== 'cancel') return undefined;
    const a = angles.current.get(event.token) ?? event.slot * step;
    const ghost = { id: event.id, token: event.token, a, kind: event.type === 'dequeue' ? 'leave' : 'poof' };
    setGhosts((now) => [...now, ghost]);
    const done = setTimeout(() => setGhosts((now) => now.filter((g) => g.id !== ghost.id)), 900);
    return () => clearTimeout(done);
  }, [event, step]);

  // Drag to look round: sideways turns, up and down tilts. It springs back on release.
  const drag = useRef(null);
  const onDown = (e) => {
    drag.current = { x: e.clientX, y: e.clientY };
    scene.current.setPointerCapture(e.pointerId);
    scene.current.classList.add('dragging');
  };
  const onMove = (e) => {
    if (!drag.current) return;
    const yaw = Math.max(-140, Math.min(140, (e.clientX - drag.current.x) * 0.5));
    const tilt = Math.max(28, Math.min(74, TILT - (e.clientY - drag.current.y) * 0.25));
    scene.current.style.setProperty('--yaw', `${yaw}deg`);
    scene.current.style.setProperty('--tilt', `${tilt}deg`);
  };
  const onUp = () => {
    drag.current = null;
    scene.current.classList.remove('dragging');
    scene.current.style.setProperty('--yaw', '0deg');
    scene.current.style.setProperty('--tilt', `${TILT}deg`);
  };

  const label = q.count
    ? `Serving tray with ${cap} slots: ${q.count} ${q.count === 1 ? 'order' : 'orders'}, front at slot ${q.front}, rear at slot ${q.rear}.`
    : `Empty serving tray with ${cap} slots.`;

  return (
    <div ref={scene} className={`tray-scene${q.count === cap ? ' full' : ''}`} role="img" aria-label={label}
         onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <div className="tray" style={{ '--spin': `${spin}deg` }}>
        <div className="tray-shadow" />
        <div className="tray-base" />
        <div className="tray-top" />
        {comet > 0 && <div key={comet} className="tray-comet" />}

        {Array.from({ length: cap }, (_, i) => (
          <div key={i} className="tray-place" style={{ '--a': `${i * step}deg` }}>
            <span className="well" />
            <span className="bill tray-ix num">{i}</span>
          </div>
        ))}

        {plates.map((p) => (
          <div key={p.token} className={`plate${p.front ? ' front' : ''}`} style={{ '--a': `${p.a}deg`, '--food': FOOD[p.token % FOOD.length] }}>
            <div className="plate-in">
              <span className="dish" />
              <span className="bill tag num">
                <b>{p.token}</b>
                {(p.front || p.rear) && <small>{p.front && p.rear ? 'FRONT · REAR' : p.front ? 'FRONT' : 'REAR'}</small>}
              </span>
              <span className="bill steam" aria-hidden="true"><i /><i /><i /></span>
            </div>
          </div>
        ))}

        {ghosts.map((g) => (
          <div key={g.id} className={`plate ghost ${g.kind}`} style={{ '--a': `${g.a}deg`, '--food': FOOD[g.token % FOOD.length] }}>
            <div className="plate-in">
              <span className="dish" />
              <span className="bill tag num"><b>{g.token}</b><small>{g.kind === 'leave' ? 'READY' : 'CANCELLED'}</small></span>
            </div>
            {g.kind === 'poof' && <span className="burst" />}
          </div>
        ))}

        <div className="bill tray-count num">
          <b>{q.count}</b>
          <span>of {cap}</span>
        </div>
      </div>
    </div>
  );
}
