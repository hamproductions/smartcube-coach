import { css } from 'styled-system/css'
import type { HandReport } from '../../../domain/hands/fingerTricks'
import { filmOf } from '../../../domain/hands/onFilm'
import { sameTurns } from '../../../sheets/algorithmTurns'
import { HandStrip } from '../../ui/HandPicture'
import { Section } from '../../ui/Page'
import { noPrint, quiet } from '../look'

const link = css({ color: 'ink', textDecoration: 'underline', textUnderlineOffset: '3px' })

/** Whose hands these are is always said: written down from a solver, or worked out. */
export function InTheHands({ id, algorithm, report, next }: { id: string; algorithm: string; report: HandReport; next: number }) {
  const film = filmOf(id)
  const [source] = report.sources
  return (
    <Section id="hands" title="In your hands" description="The turning layer is yellow, and the coloured part of the hand turns it. The short bars are your thumbs: a ring means a new grip, and a thumb behind the cube is not shown. Dots show how many fingers a double turn uses.">
      <HandStrip motions={report.motions} next={next} />
      <p className={quiet}>
        {report.by
          ? <>This is how {report.by} turns it: <a href={source.url} target="_blank" rel="noreferrer" className={link}>{source.name}</a>.</>
          : <>We found no guide that says which finger to use for every turn here, so this is worked out with <a href="https://trangium.github.io/MovecountCoefficient/" target="_blank" rel="noreferrer" className={link}>trangium's hand model</a>, one good way and not the only one.{report.sources.map(({ turn, name, url }) => <span key={url}> {turn} is from <a href={url} target="_blank" rel="noreferrer" className={link}>{name}</a>.</span>)}</>}
      </p>
      {film && (
        <p className={css(noPrint)}>
          <a href={film.url} target="_blank" rel="noreferrer" className={link}>Watch CubeHead's hands on this case</a>
          {!sameTurns(film.algorithm, algorithm) && <span className={quiet}> He turns {film.algorithm}</span>}
        </p>
      )}
    </Section>
  )
}
