import { InspectionSwitches } from '../solve/InspectionSwitches'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { setLetterKeys, useLetterKeys } from '../../app/letterKeys'
import { navigate, routeHref } from '../../app/route'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import { Switch } from '../ui/Switch'
import { css, cx } from 'styled-system/css'
import { SyncPanel } from '../../personal/SyncPanel'
import { schemeFor, type StickerColor } from '../ui/LastLayerDiagram'
import { MARKED_SOLVED, resetTrackedCubeToSolved, useCubeConnection } from '../../device/CubeConnection'
import { bluetoothSource } from '../../device/sources'
import { supportsWebBluetooth } from '../../device/webBluetooth'
import { HistoryImport } from '../coach/HistoryImport'
import { repositories } from '../../storage/database'
import { KINDS, kindOf, type SolveKind } from '../../domain/solveKind'
import { downloadBackup, downloadCsTimerCsv, exportAllData, exportSessionAsCsTimerCsv } from '../../storage/transfer'
import { readPreferences, writePreference, type Preferences } from '../../storage/preferences'
import { parseAppSettings, type SettingsStore } from '../../domain/ao1k/settings'
import { Ao1kSettingsPanel } from '../ao1k/Ao1kSettingsPanel'
import { AddBackup } from './AddBackup'
import { DiagnosticsPanel } from './DiagnosticsPanel'
import { InstallSection } from './InstallSection'
import { PwaStatus } from '../PwaStatus'
import { DASH, PageHeader, Section, card, mono, pageFrame, primaryButton, secondaryButton, textInput } from '../ui/Page'

const COLOURS: StickerColor[] = ['white', 'yellow', 'green', 'blue', 'red', 'orange']

const ao1kStore: SettingsStore = {
  async read() {
    const record = await repositories.settings.get('ao1k-settings')
    return parseAppSettings(record?.value)
  },
  async write(settings) {
    await repositories.settings.put({ key: 'ao1k-settings', value: settings })
  }
}

const group = cx(card, css({ p: { base: '4', md: '5' }, display: 'flex', flexDirection: 'column', gap: '4' }))
const note = css({ fontSize: 'sm', color: 'inkVariant', maxW: '70ch' })

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className={css({ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '4', py: '2', borderTopWidth: '1px', borderColor: 'floating', _first: { borderTopWidth: '0', pt: '0' } })}>
      <dt className={css({ color: 'inkVariant', fontSize: 'sm' })}>{label}</dt>
      <dd className={cx(mono, css({ m: '0', fontSize: 'sm', textAlign: 'right', minW: '0', overflowWrap: 'anywhere', color: value === DASH ? 'inkVariant' : 'ink' }))}>{value}</dd>
    </div>
  )
}

const row = css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '3', minH: '56px', px: '5', color: 'ink', textDecoration: 'none', fontSize: 'md', fontWeight: 'medium', borderRadius: 'control', _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' } })

/** One row for each part. `shown` is the part that lies open, from the address. */
export function SettingsHub({ shown }: { shown?: string }) {
  const cube = useCubeConnection()
  const [prefs, setPrefs] = useState<Preferences>()
  const [counts, setCounts] = useState<{ solves: number; stages: number; studies: number; kinds: SolveKind[] }>()
  const [busy, setBusy] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [diagnostics, setDiagnostics] = useState(false)
  const bluetooth = supportsWebBluetooth()
  const hasLetterKeys = useLetterKeys()

  const countAgain = useCallback(() => {
    void Promise.all([repositories.solves.all(), repositories.stages.all(), repositories.studies.all()])
      .then(([solves, stages, studies]) => setCounts({ solves: solves.length, stages: stages.length, studies: studies.length, kinds: KINDS.map(({ id }) => id).filter((id) => solves.some((solve) => kindOf(solve) === id)) }))
      .catch(() => undefined)
  }, [])
  useEffect(() => {
    void readPreferences().then(setPrefs).catch(() => undefined)
    countAgain()
  }, [countAgain])

  const setPref = <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    void writePreference(key, value).then(setPrefs)
  }

  const connect = () => {
    void cube.connect(bluetoothSource({ requestInitialState: true }))
      .catch((error: unknown) => cube.setStatus(error instanceof Error ? error.message : 'Could not connect to your cube. Turn a side to wake it, then try again.'))
  }

  const invalidHold = prefs !== undefined && !schemeFor(prefs.diagramTopColor, prefs.diagramFrontColor)

  const parts: Array<{ id: string; label: string; body: ReactNode }> = [
    { id: 'cube', label: 'Cube', body: (
      <Section id="cube" title="Cube">
        <div className={group}>
          <dl className={css({ m: '0' })}>
            <Row label="Device" value={cube.handle?.name || DASH} />
            <Row label="Protocol" value={cube.handle?.protocol || DASH} />
            <Row label="MAC address" value={cube.handle?.mac || DASH} />
            <Row label="Battery" value={cube.batteryLevel === undefined ? DASH : `${cube.batteryLevel}%`} />
            <Row label="Status" value={<span className={css({ fontFamily: 'sans' })}>{cube.status}</span>} />
          </dl>
          <div className={css({ display: 'flex', gap: '2', flexWrap: 'wrap' })}>
            {cube.handle
              ? <button type="button" onClick={() => void cube.disconnect()} className={secondaryButton}>Disconnect</button>
              : <button type="button" onClick={connect} disabled={cube.connecting || !bluetooth} className={primaryButton}>{cube.connecting ? 'Connecting...' : 'Connect cube'}</button>}
            <button
              type="button"
              onClick={() => { void resetTrackedCubeToSolved().then(() => { cube.setStatus(MARKED_SOLVED); setNotice('Tracking restarted. The app now treats your cube as solved.') }) }}
              className={secondaryButton}
            >Reset tracking</button>
          </div>
          <p className={note}>
            {bluetooth ? 'Reset tracking tells the app the cube in your hands is solved. Use it when the cube on screen no longer matches yours.' : 'This browser cannot connect to a smart cube. Use Chrome or Edge on a computer or an Android device.'}
          </p>
          {notice && <p role="status" className={css({ fontSize: 'sm', color: 'good' })}>{notice}</p>}
        </div>
      </Section>
    ) },
    { id: 'solving', label: 'Solving', body: (
      <Section id="solving" title="Solving">
        <div className={group}>
          <InspectionSwitches />
          <Switch isOn={hasLetterKeys} onChange={setLetterKeys} label="Letter and number keys in the trainers" />
          <div className={css({ display: 'flex', flexDirection: 'column', gap: '3', pt: '4', borderTopWidth: '1px', borderColor: 'floating' })}>
            <div className={css({ display: 'flex', flexDirection: 'column', gap: '0.5' })}>
              <span>How you hold the cube</span>
              <span className={note}>The cube on the Solve page, replays, and OLL and PLL pictures follow this hold. F2L pictures keep the standard colours.</span>
            </div>
            <div className={css({ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 10rem))', gap: '3' })}>
              {([['diagramTopColor', 'Top colour'], ['diagramFrontColor', 'Front colour']] as const).map(([key, label]) => (
                <label key={key} className={css({ display: 'flex', flexDirection: 'column', gap: '1.5', fontSize: 'sm', color: 'inkVariant' })}>
                  {label}
                  <select
                    value={prefs?.[key] ?? (key === 'diagramTopColor' ? 'yellow' : 'green')}
                    onChange={(event) => setPref(key, event.target.value as StickerColor)}
                    className={cx(textInput, css({ cursor: 'pointer', textTransform: 'capitalize' }))}
                  >
                    {COLOURS.map((colour) => <option key={colour} value={colour}>{colour[0].toUpperCase() + colour.slice(1)}</option>)}
                  </select>
                </label>
              ))}
            </div>
            {invalidHold && <p role="alert" className={css({ fontSize: 'sm', color: 'error' })}>Those two colours cannot be on top and in front together. Pick two that share an edge.</p>}
          </div>
        </div>
      </Section>
    ) },
    { id: 'look', label: 'Colours and speed', body: (
      <Section id="look" title="Cube look">
        <div className={group}>
          <div className={css({ display: 'flex', flexDirection: 'column', gap: '2' })}>
            <div className={css({ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '3' })}>
              <label htmlFor="playback-speed">Case playback speed</label>
              <span className={cx(mono, css({ fontSize: 'sm', color: 'good' }))}>{(prefs?.playbackSpeed ?? 1).toFixed(1)}x</span>
            </div>
            <input
              id="playback-speed"
              type="range"
              min="0.5"
              max="2"
              step="0.1"
              value={prefs?.playbackSpeed ?? 1}
              onChange={(event) => setPref('playbackSpeed', Number(event.target.value))}
              className={css({ w: 'full', minH: '44px', accentColor: 'ink', cursor: 'pointer' })}
            />
            <span className={note}>How fast algorithms play in the trainers.</span>
          </div>
          <div className={css({ display: 'flex', flexDirection: 'column', gap: '3', pt: '4', borderTopWidth: '1px', borderColor: 'floating' })}>
            <p className={note}>The colours below are saved on this device and used for every 3D cube in the app.</p>
            <Ao1kSettingsPanel store={ao1kStore} />
          </div>
        </div>
      </Section>
    ) },
    { id: 'install', label: 'Install', body: (
      <InstallSection />
    ) },
    { id: 'history', label: 'Solves from acubemy', body: (
      <HistoryImport />
    ) },
    { id: 'sync', label: 'Same solves on every device', body: (
      <SyncPanel />
    ) },
    { id: 'data', label: 'Data', body: (
      <Section id="data" title="Data">
        <div className={group}>
          <PwaStatus />
          <p className={cx(mono, css({ fontSize: 'sm', color: 'inkVariant', pt: '4', borderTopWidth: '1px', borderColor: 'floating' }))}>
            {counts ? `${counts.solves} solves, ${counts.stages} stages, ${counts.studies} saved studies` : DASH}
          </p>
          <div className={css({ display: 'flex', gap: '2', flexWrap: 'wrap' })}>
            <button
              type="button"
              disabled={busy !== undefined}
              onClick={() => {
                setBusy('export')
                void exportAllData().then(downloadBackup).finally(() => setBusy(undefined))
              }}
              className={secondaryButton}
            >{busy === 'export' ? 'Exporting...' : 'Export all data'}</button>
            {(counts?.kinds.length ? counts.kinds : ['default' as const]).map((kind) => (
              <button
                key={kind}
                type="button"
                disabled={busy !== undefined || counts?.solves === 0}
                onClick={() => {
                  setBusy(kind)
                  void exportSessionAsCsTimerCsv(kind).then((csv) => downloadCsTimerCsv(csv, kind)).finally(() => setBusy(undefined))
                }}
                className={secondaryButton}
              >{busy === kind ? 'Exporting...' : kind === 'default' ? 'Export solves for csTimer' : `Export ${KINDS.find(({ id }) => id === kind)!.name.toLowerCase()} solves for csTimer`}</button>
            ))}
            <AddBackup onAdded={countAgain} />
          </div>
          <p className={note}>The full export is a JSON backup of every solve, stage, study and setting. Adding one only fills in what is missing here. A csTimer file holds the times for one kind of solve.</p>
        </div>
      </Section>
    ) },
    { id: 'diagnostics', label: 'Diagnostics', body: (
      <Section id="diagnostics" title="Diagnostics" description="Developer tools for checking the cube connection.">
        <details
          open={diagnostics}
          onToggle={(event) => setDiagnostics((event.currentTarget as HTMLDetailsElement).open)}
          className={card}
        >
          <summary className={css({
            display: 'flex', alignItems: 'center', minH: '44px', px: '4', cursor: 'pointer', fontSize: 'sm', fontWeight: 'medium', listStyle: 'none',
            _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-2px' },
            '&::-webkit-details-marker': { display: 'none' }
          })}>
            {diagnostics ? 'Hide developer tools' : 'Show developer tools'}
          </summary>
          {diagnostics && <div className={css({ p: { base: '4', md: '5' }, borderTopWidth: '1px', borderColor: 'floating' })}><DiagnosticsPanel /></div>}
        </details>
      </Section>
    ) }
  ]
  const open = parts.find((part) => part.id === shown)
  return (
    <div className={pageFrame}>
      <PageHeader title="Settings" />
      <ul className={cx(card, css({ listStyle: 'none', m: '0', p: '0', maxW: '36rem' }))}>
        {parts.map((part) => <li key={part.id} className={css({ borderTopWidth: '1px', borderColor: 'floating', _first: { borderTopWidth: '0' } })}><a href={routeHref({ section: 'settings', detail: part.id })} className={row}>{part.label}<span aria-hidden className={css({ color: 'inkVariant' })}><Icon d="M9 6l6 6-6 6" size={18} strokeWidth={2.4} /></span></a></li>)}
      </ul>
      {open && <Sheet label={open.label} onClose={() => navigate({ section: 'settings' })}><div className={css({ '& section > div:first-child h2': { srOnly: true } })}>{open.body}</div></Sheet>}
    </div>
  )
}
