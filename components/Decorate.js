'use client';
import { useState } from 'react';
import { FRAMES, FILTERS, FONTS, DECO_COLORS, STICKERS } from '@/lib/strip';

// The "decorate your strip" panel shown once both halves are in.
export default function Decorate({
  style, onStyle, color, onColor, size, onSize,
  onSticker, onText, selected, onRemove, onUndo, onClear, canUndo,
}) {
  const [text, setText] = useState('');
  const addText = () => { if (text.trim()) { onText(text.trim()); setText(''); } };

  return (
    <div className="decor">
      <div className="tag">decorate your strip</div>

      <h3>Strip colour</h3>
      <div className="swatches">
        {FRAMES.map(f => (
          <button key={f.id} type="button" className={`sw${style.frame === f.id ? ' on' : ''}`}
            style={{ background: f.bg }} title={f.name} aria-label={`${f.name} strip`} aria-pressed={style.frame === f.id}
            onClick={() => onStyle({ frame: f.id })} />
        ))}
      </div>

      <h3>Photo look</h3>
      <div className="chips">
        {FILTERS.map(f => (
          <button key={f.id} type="button" className={`chip${style.filter === f.id ? ' on' : ''}`}
            aria-pressed={style.filter === f.id} onClick={() => onStyle({ filter: f.id })}>{f.name}</button>
        ))}
      </div>

      <h3>Caption</h3>
      <input type="text" value={style.caption} maxLength={28} placeholder="The Booth"
        onChange={e => onStyle({ caption: e.target.value })} aria-label="Strip caption" />
      <label>Text style
        <select value={style.font} onChange={e => onStyle({ font: e.target.value })}>
          {FONTS.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </label>

      <h3>Stickers</h3>
      <p className="hint2">Tap one, then drag it anywhere on the strip.</p>
      <div className="stickers">
        {STICKERS.map(s => (
          <button key={s} type="button" className="stk" onClick={() => onSticker(s)} aria-label={`Add ${s} sticker`}>{s}</button>
        ))}
      </div>

      <h3>Your own text</h3>
      <div className="row">
        <input type="text" value={text} maxLength={30} placeholder="happy holidays"
          onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && addText()} aria-label="Custom text" />
        <button type="button" className="ghost" onClick={addText}>Add</button>
      </div>

      <h3>Decoration colour</h3>
      <div className="swatches small">
        {DECO_COLORS.map(c => (
          <button key={c} type="button" className={`sw${color === c ? ' on' : ''}`} style={{ background: c }}
            aria-label={`Colour ${c}`} aria-pressed={color === c} onClick={() => onColor(c)} />
        ))}
      </div>

      <label>Decoration size
        <input type="range" min="14" max="72" value={size} onChange={e => onSize(+e.target.value)} />
      </label>

      <div className="btns">
        <button type="button" className="ghost" disabled={!selected} onClick={onRemove}>Remove selected</button>
        <button type="button" className="ghost" disabled={!canUndo} onClick={onUndo}>Undo</button>
        <button type="button" className="ghost" onClick={onClear}>Clear</button>
      </div>
      <p className="hint2">Tap a sticker on the strip to select it. Drag to move, arrow keys to nudge.</p>
    </div>
  );
}