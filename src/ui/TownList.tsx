import { useEffect, useRef, useState } from 'react'
import { deleteTown, importTown, listTowns, type TownSummary } from '../game/saves'

/** Saved towns on the title screen: continue, delete (with confirmation), import a save file. */
export function TownList({ onContinue }: { onContinue: (id: string) => void }) {
  const [towns, setTowns] = useState<TownSummary[] | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const refresh = () => listTowns().then(setTowns).catch(() => setTowns([]))
  useEffect(() => {
    refresh()
  }, [])

  const onImport = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    try {
      await importTown(await file.text())
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not import that file.')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <>
      {towns && towns.length > 0 && (
        <div className="town-list" aria-label="Saved towns">
          {towns.map((t) => (
            <div key={t.id} className="town-row">
              <button type="button" className="name" data-role="info" data-size="lg" onClick={() => onContinue(t.id)} title={`Seed ${t.seed} · ${t.size}`}>
                ▶ {t.townName} <span className="meta">· day {t.day} · 🪙 {t.coins}</span>
              </button>
              {confirming === t.id ? (
                <>
                  <button
                    type="button"
                    data-role="danger"
                    data-size="sm"
                    onClick={async () => {
                      await deleteTown(t.id)
                      setConfirming(null)
                      refresh()
                    }}
                  >
                    Delete forever
                  </button>
                  <button type="button" data-size="sm" onClick={() => setConfirming(null)}>Keep</button>
                </>
              ) : (
                <button type="button" data-role="danger" data-size="sm" aria-label={`Delete ${t.townName}`} onClick={() => setConfirming(t.id)}>
                  🗑
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <button type="button" onClick={() => fileRef.current?.click()}>
        Import save file
      </button>
      <input ref={fileRef} type="file" accept=".json,application/json" hidden aria-label="Import save file" onChange={(e) => onImport(e.target.files?.[0])} />
      {error && <div className="error" role="alert">{error}</div>}
    </>
  )
}
