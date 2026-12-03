import { useState } from 'react';
import { Plus, X } from '../icons';
import { closeDialog } from '../ui';
import { providerName } from '../util';
import { Dialog } from './Common';
import { HOSTED } from '../mode';
import type { Provider } from '../types';
import { freshRule, full, MAX_LIMIT, ORDER_LABELS, READY_MADE, RULE_LABELS, type SmartOrder, type SmartRule, type SmartRuleKind, type SmartRules } from '../smart';

const SERVICES: Provider[] = ['YOUTUBE_MUSIC', 'SOUNDCLOUD', 'SPOTIFY', 'BANDCAMP', 'VK', 'APPLE_MUSIC', 'DEEZER', 'TIDAL', 'LOCAL'];

/**
 * Makes a smart playlist, or changes one's rules: its name and the ready-made ones (when making one), every rule or
 * any, each rule with its one value, how many songs at most, and their order.
 */
export function SmartDialog({ title, initial, making, submit }: { title: string; initial?: SmartRules; making: boolean; submit: (name: string, rules: SmartRules) => void }) {
  const [name, setName] = useState('');
  const [rules, setRules] = useState(full(initial ?? {}));
  const change = (at: number, rule: SmartRule) => setRules({ ...rules, rules: rules.rules.map((r, i) => (i === at ? rule : r)) });
  return (
    <Dialog
      title={title}
      buttons={<>
        <button className="button" onClick={closeDialog}>Cancel</button>
        <button className="button primary" disabled={making && !name.trim()} onClick={() => { closeDialog(); submit(name.trim(), rules); }}>{making ? 'Make it' : 'Save'}</button>
      </>}
    >
      <div className="smart-dialog">
        {making && <>
          <input className="field" autoFocus placeholder="Its name" value={name} onChange={(e) => setName(e.target.value)} />
          <b>Start from</b>
          <div className="chips">{READY_MADE.map(([made, madeRules]) => <button key={made} className="chip" onClick={() => { setName(made); setRules(full(madeRules)); }}>{made}</button>)}</div>
        </>}
        <b>Songs that match</b>
        <div className="chips">{[true, false].map((all) => <button key={String(all)} className={`chip ${rules.matchAll === all ? 'on' : ''}`} onClick={() => setRules({ ...rules, matchAll: all })}>{all ? 'Every rule' : 'Any rule'}</button>)}</div>
        {rules.rules.map((rule, at) => (
          <div key={at} className="smart-rule">
            <span>{RULE_LABELS[rule.kind].replace(' …', '').replace('…', '')}</span>
            {rule.kind === 'ARTIST' ? <input className="field" placeholder="Name" value={rule.text ?? ''} onChange={(e) => change(at, { ...rule, text: e.target.value.slice(0, 80) })} />
              : rule.kind === 'SERVICE' ? <select className="field" value={rule.text} onChange={(e) => change(at, { ...rule, text: e.target.value })}>{SERVICES.map((s) => <option key={s} value={s}>{providerName[s]}</option>)}</select>
              : rule.kind === 'LIKED' || rule.kind === 'NOT_LIKED' ? <span />
              : <input className="field" inputMode="numeric" value={rule.number ?? 0} onChange={(e) => change(at, { ...rule, number: Number(e.target.value.replace(/\D/g, '').slice(0, 5)) || 0 })} />}
            <button className="icon-button" aria-label="Remove this rule" onClick={() => setRules({ ...rules, rules: rules.rules.filter((_, i) => i !== at) })}><X size={16} /></button>
          </div>
        ))}
        <label className="smart-rule"><Plus size={16} />
          <select className="field" value="" onChange={(e) => e.target.value && setRules({ ...rules, rules: [...rules.rules, freshRule(e.target.value as SmartRuleKind)] })}>
            <option value="">Add a rule…</option>
            {(Object.keys(RULE_LABELS) as SmartRuleKind[]).map((k) => <option key={k} value={k}>{RULE_LABELS[k]}</option>)}
          </select>
        </label>
        <b>At most</b>
        <div className="chips">{[25, 50, 100, 200, MAX_LIMIT].map((n) => <button key={n} className={`chip ${rules.limit === n ? 'on' : ''}`} onClick={() => setRules({ ...rules, limit: n })}>{n} songs</button>)}</div>
        <b>In order</b>
        <div className="chips">{(Object.keys(ORDER_LABELS) as SmartOrder[]).map((o) => <button key={o} className={`chip ${rules.order === o ? 'on' : ''}`} onClick={() => setRules({ ...rules, order: o })}>{ORDER_LABELS[o]}</button>)}</div>
        <p>Chosen from the songs played {HOSTED ? 'in this browser' : 'on this computer'} and the songs in your playlists, again each time it is opened.</p>
      </div>
    </Dialog>
  );
}
