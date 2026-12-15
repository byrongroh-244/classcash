/**
 * Quick adds: tap students to select them, then tap a reason.
 * Right side: who's in the hall and everything that's happened today.
 */
import { useState } from 'react'
import { useData, isLocked } from '../../lib/data'
import { award, awardRule, undoBatch, undoTx, lastUndoableBatch, checkIn, freeHallPass, sell, saleCheck, setLock } from '../../lib/actions'
import { timeStr, passStatus } from '../../lib/dates'
import { Amt, Overlay, Toast, Icon } from '../../components/ui'
import type { EarnRule, Student, StoreItem, Tx } from '../../lib/types'

export default function Dashboard() {
  const data = useData()
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [toast, setToast] = useState<{ text: string; batch: string; key: number } | null>(null)
  const [custom, setCustom] = useState<'bonus' | 'fine' | null>(null)
  const [selling, setSelling] = useState<Student | null>(null)
  const [saleToast, setSaleToast] = useState<{ text: string; txId: string; key: number } | null>(null)

  const selected = data.students.filter(s => sel.has(s.id))
  const toggle = (id: string) => setSel(prev => {
    const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n
  })
  const names = (list: Student[]) =>
    list.length === data.students.length ? 'whole class' : list.length <= 3 ? list.map(s => s.name).join(', ') : `${list.length} students`

  const give = async (rule: EarnRule) => {
    const who = rule.wholeClass && selected.length === 0 ? data.students : selected
    if (!who.length) return
    const batch = await awardRule(who, rule)
    setSaleToast(null); setToast({ text: `${rule.amount < 0 ? '−' + -rule.amount : '+' + rule.amount} ${rule.label} for ${names(who)}`, batch, key: Date.now() })
    setSel(new Set())
  }

  const incident = data.rules.filter(r => r.kind === 'incident')
  const last = lastUndoableBatch(data)

  return (
    <div className="dash">
      <div className="dash-main">
        <div className="row" style={{ padding: '12px 20px 0' }}>
          <span className="slate grow" style={{ fontSize: 14 }}>
            {selected.length ? <><b>{selected.length}</b> selected</> : 'Tap students to select them, then tap a reason below.'}
          </span>
          <button className="btn sm" onClick={() => setSel(new Set(data.students.map(s => s.id)))}>Select all</button>
          <button className="btn sm" disabled={!selected.length} onClick={() => setSel(new Set())}>Clear</button>
        </div>
        <div className="scroll" style={{ flex: 1 }}>
          <div className="stu-grid">
            {data.students.map(s => {
              const on = sel.has(s.id)
              return (
                <button key={s.id} className={`stu-tile ${on ? 'sel' : ''} ${isLocked(data, s) ? 'locked' : ''}`} onClick={() => toggle(s.id)}>
                  {on && <span className="check"><Icon name="check" size={13} light /></span>}
                  {data.hall.some(h => h.studentId === s.id) && <span className="hall"><Icon name="person-simple-walk" size={16} /></span>}
                  {isLocked(data, s) && <span className="lockb" title={s.lock?.reason}><Icon name="lock-simple" size={14} /></span>}
                  <div className="n">{s.name}</div>
                  <Amt n={s.balance} className={s.balance < 0 ? 'neg' : 'slate'} />
                </button>
              )
            })}
          </div>
        </div>
        <div className="action-bar">
          {incident.map(r => {
            const isClass = r.wholeClass && selected.length === 0
            return (
              <button key={r.id} className={`earn-btn ${r.amount < 0 ? 'fine' : r.wholeClass ? 'class' : ''}`}
                disabled={!selected.length && !r.wholeClass} onClick={() => give(r)}>
                <Icon name={r.icon} size={22} />{r.label}{isClass && ' (all)'}<span className="plus">{r.amount < 0 ? `−${-r.amount}` : `+${r.amount}`}</span>
              </button>
            )
          })}
          <button className="earn-btn" disabled={!selected.length} onClick={() => setCustom('bonus')}><Icon name="plus" size={18} /> Custom</button>
          <button className="earn-btn fine" disabled={!selected.length} onClick={() => setCustom('fine')}><Icon name="minus" size={18} /> Fine</button>
          <button className="btn" disabled={selected.length !== 1} title="No-charge bathroom pass"
            onClick={async () => { await freeHallPass(selected[0], 5); setSel(new Set()) }}><Icon name="toilet" size={18} /> Free pass</button>
          <button className="btn" disabled={selected.length !== 1} title="Sell a store item to this student (works while the store is closed)"
            onClick={() => setSelling(selected[0])}><Icon name="storefront" size={18} /> Sell</button>
          {(() => {
            const allLocked = selected.length > 0 && selected.every(s => isLocked(data, s))
            return (
              <button className="btn" disabled={!selected.length} title="Locked accounts can't shop or bank until tomorrow"
                onClick={async () => { await setLock(data, selected, !allLocked); setSel(new Set()) }}>
                <Icon name="lock-simple" size={18} /> {allLocked ? 'Unlock' : 'Lock'}
              </button>
            )
          })()}
        </div>
      </div>

      <aside className="dash-side">
        <div className="row" style={{ padding: '14px 16px 6px' }}>
          <span className="label grow">In the hall</span>
          <span className="muted" style={{ fontSize: 12 }}>max {data.settings.maxInHall}</span>
        </div>
        {data.hall.length === 0 && <p className="muted" style={{ padding: '0 16px', fontSize: 13 }}>Nobody</p>}
        {data.hall.map(h => {
          const st = passStatus(h, data.now)
          const late = data.settings.hallFineOn && st.out > data.settings.hallFineAfterMin * 60000
          return (
            <div key={h.studentId} className={`hall-card ${st.over ? 'over' : ''}`}>
              <div className="grow">
                <b>{h.name}</b>
                <div style={{ fontSize: 12, opacity: .85 }}>{h.label} · out since {timeStr(h.start)}{late ? ' · late' : ''}</div>
              </div>
              <span className="mono">{st.text}</span>
              <button className="btn sm" title="Check them back in (logs the time, and the late fine if it applies)" onClick={() => checkIn(data, h.studentId)}>Back</button>
            </div>
          )
        })}

        <div className="row" style={{ padding: '18px 16px 6px' }}>
          <span className="label grow">Today</span>
          {last && <button className="btn sm" onClick={() => undoBatch(data, last.batch)}><Icon name="arrow-counter-clockwise" size={14} /> Undo last</button>}
        </div>
        <div className="scroll" style={{ flex: 1 }}>
          {data.todayTx.length === 0 && <p className="muted" style={{ padding: '0 16px', fontSize: 13 }}>Nothing yet today.</p>}
          {feed(data.todayTx).map(f => (
            <div key={f.key} className={`feed-row ${f.undone ? 'undone' : ''}`}>
              <span className="muted mono" style={{ fontSize: 11, width: 54 }}>{timeStr(f.ts)}</span>
              <span className="grow"><b>{f.who}</b> <span className="slate">{f.student && <Icon name="shopping-cart-simple" size={14} style={{ marginRight: 3, verticalAlign: -2 }} />}{f.label}</span></span>
              {f.amount !== 0 && <Amt n={f.amount} sign className={f.amount > 0 ? 'pos' : 'neg'} />}
              {f.canUndo
                ? <button className="x-btn" title="Undo" onClick={() => f.batch ? undoBatch(data, f.batch) : undoTx(f.txs)}><Icon name="arrow-counter-clockwise" size={16} /></button>
                : <span style={{ width: 28 }} />}
            </div>
          ))}
        </div>
      </aside>

      {custom && (
        <CustomModal kind={custom} who={names(selected)} onClose={() => setCustom(null)} onApply={async (amount, reason) => {
          const signed = custom === 'fine' ? -amount : amount
          const batch = await award(selected, reason, signed, custom === 'fine' ? 'fine' : 'bonus', undefined, custom !== 'fine')
          setSaleToast(null); setToast({ text: `${signed > 0 ? '+' : ''}${signed} ${reason} for ${names(selected)}`, batch, key: Date.now() })
          setCustom(null); setSel(new Set())
        }} />
      )}

      {selling && (
        <SellModal s={data.students.find(x => x.id === selling.id) || selling} onClose={() => setSelling(null)}
          onSold={(item, txId) => {
            setToast(null)
            setSaleToast({ text: `Sold ${item.label} to ${selling.name} (−${item.price})`, txId, key: Date.now() })
            setSelling(null); setSel(new Set())
          }} />
      )}

      {saleToast && (
        <Toast key={saleToast.key} onDone={() => setSaleToast(null)}>
          <span className="row"><Icon name="check" size={16} light />{saleToast.text}</span>
          <button onClick={() => { const t = data.todayTx.find(x => x.id === saleToast.txId); if (t) undoTx([t]); setSaleToast(null) }}>Undo</button>
        </Toast>
      )}

      {toast && (
        <Toast key={toast.key} onDone={() => setToast(null)}>
          <span className="row"><Icon name="check" size={16} light />{toast.text}</span>
          <button onClick={() => { undoBatch(data, toast.batch); setToast(null) }}>Undo</button>
        </Toast>
      )}
    </div>
  )
}

function CustomModal({ kind, who, onClose, onApply }: { kind: 'bonus' | 'fine'; who: string; onClose: () => void; onApply: (amount: number, reason: string) => void }) {
  const [amount, setAmount] = useState(kind === 'fine' ? 2 : 5)
  const [reason, setReason] = useState('')
  const presets = kind === 'fine' ? ['Phone out', 'Disruption', 'Late', 'Unprepared'] : ['Helping a classmate', 'Great work', 'Extra effort']
  return (
    <Overlay onClose={onClose}>
      <div className="modal">
        <h2>{kind === 'fine' ? 'Fine' : 'Custom bonus'}</h2>
        <p className="slate" style={{ marginBottom: 18 }}>{who}</p>
        <div className="row" style={{ justifyContent: 'center', gap: 16, marginBottom: 18 }}>
          <button className="key" style={{ width: 64, height: 64 }} onClick={() => setAmount(a => Math.max(1, a - 1))}>−</button>
          <span className={`mono ${kind === 'fine' ? 'neg' : 'pos'}`} style={{ fontSize: 44, minWidth: 90 }}>{kind === 'fine' ? '−' : '+'}{amount}</span>
          <button className="key" style={{ width: 64, height: 64 }} onClick={() => setAmount(a => a + 1)}>+</button>
        </div>
        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', marginBottom: 10 }}>
          {presets.map(p => <button key={p} className={`btn sm ${reason === p ? 'dark' : ''}`} onClick={() => setReason(p)}>{p}</button>)}
        </div>
        <input className="input" placeholder="Reason (optional)" value={reason} onChange={e => setReason(e.target.value)} style={{ marginBottom: 18 }} />
        <div className="row">
          <button className="btn lg grow" onClick={onClose}>Cancel</button>
          <button className={`btn lg grow ${kind === 'fine' ? 'red' : 'green'}`}
            onClick={() => onApply(amount, reason.trim() || (kind === 'fine' ? 'Fine' : 'Bonus'))}>
            {kind === 'fine' ? 'Fine' : 'Give'}
          </button>
        </div>
      </div>
    </Overlay>
  )
}

/** Collapse each multi-student tap (same batch) into one feed row. */
function feed(txs: Tx[]) {
  const out: { key: string; ts: number; who: string; label: string; amount: number; undone: boolean; canUndo: boolean; student: boolean; batch?: string; txs: Tx[] }[] = []
  const seen = new Set<string>()
  for (const t of txs) {
    const group = t.batch ? txs.filter(x => x.batch === t.batch) : [t]
    if (t.batch) { if (seen.has(t.batch)) continue; seen.add(t.batch) }
    const live = group.filter(x => !x.undone && x.kind !== 'reverse' && x.kind !== 'reset')
    const people = new Set(group.map(x => x.studentId)).size
    const daily = group.some(x => x.kind === 'daily')
    const single = group.length === 1
    out.push({
      key: t.batch || t.id,
      ts: t.ts,
      who: single ? t.studentName : `${people} student${people === 1 ? '' : 's'}`,
      label: single ? t.label : daily ? 'Daily check-off' : t.label,
      amount: group.reduce((n, x) => n + (x.undone && live.length ? 0 : x.amount), 0),
      undone: live.length === 0 && !group.some(x => x.kind === 'reverse'),
      canUndo: live.length > 0,
      student: t.by === 'student',
      batch: single ? undefined : t.batch,
      txs: group,
    })
  }
  return out
}

/** Pick a store item, see any warnings, sell it. */
function SellModal({ s, onClose, onSold }: { s: Student; onClose: () => void; onSold: (item: StoreItem, txId: string) => void }) {
  const data = useData()
  const [pick, setPick] = useState<StoreItem | null>(null)
  const [busy, setBusy] = useState(false)
  const items = data.items.filter(i => i.tier !== 'daily' && (i.active || i.tier === 'saver'))
  const check = pick ? saleCheck(data, s, pick) : null
  return (
    <Overlay onClose={onClose}>
      <div className="modal wide">
        <div className="row" style={{ marginBottom: 4 }}>
          <h2 className="grow">Sell to {s.name}</h2>
          <span className="slate">Balance <Amt n={s.balance} className={s.balance < 0 ? 'neg' : ''} /></span>
        </div>
        {!pick ? (
          <>
            <p className="slate" style={{ fontSize: 14, marginBottom: 12 }}>Works even while the store is closed. It's logged like a normal purchase.</p>
            <div className="sell-grid">
              {items.map(i => {
                const c = saleCheck(data, s, i)
                return (
                  <button key={i.id} className={`sell-item ${c.block ? 'blocked' : c.warn.length ? 'warn' : ''}`} disabled={!!c.block} onClick={() => setPick(i)}>
                    <Icon name={i.icon} size={28} />
                    <span className="grow" style={{ textAlign: 'left' }}>
                      <b>{i.label}</b>
                      <small>{c.block ? c.block.replace(`${s.name} is `, '') : c.warn[0] || (i.tier === 'saver' ? 'Buy-in' : 'Ready')}</small>
                    </span>
                    <Amt n={i.price} />
                  </button>
                )
              })}
            </div>
            <button className="btn block" style={{ marginTop: 16 }} onClick={onClose}>Cancel</button>
          </>
        ) : (
          <div style={{ textAlign: 'center' }}>
            <Icon name={pick.icon} size={56} />
            <h2 style={{ marginTop: 6 }}>{pick.label}</h2>
            <p className="slate" style={{ margin: '6px 0 14px' }}>
              {s.name} pays <Amt n={pick.price} />
              {pick.tier === 'saver' && (data.banks[s.id]?.[pick.id] || 0) > 0 && <> (banked credits first)</>}
            </p>
            {check?.warn.map(w => <div key={w} className="sell-warn">{w}</div>)}
            <div className="row" style={{ marginTop: 18 }}>
              <button className="btn lg grow" onClick={() => setPick(null)}>Back</button>
              <button className="btn lg green grow" disabled={busy || !!check?.block} onClick={async () => {
                setBusy(true); const id = await sell(data, s, pick); setBusy(false)
                if (id) onSold(pick, id)
              }}>{check?.warn.length ? 'Sell anyway' : 'Sell'}</button>
            </div>
          </div>
        )}
      </div>
    </Overlay>
  )
}
