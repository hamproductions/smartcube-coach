import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CASE_SETS } from '../train/cases/catalogue'
import { BrowsePage } from './BrowsePage'
import { caseHeading, casesIn, findCase, placeItem } from './cases/library'
import { GUIDES, TOPICS, WORDS, guidesIn } from './content'

const NUMBERED = /\b(OLL|PLL|F2L|COLL|CMLL|ZBLL|ZBLS|WV|VHLS|OLLCP)[ -]?\d+/

beforeEach(() => { window.location.hash = '#/browse' })
afterEach(cleanup)

const LONG = { timeout: 15_000 }

describe('Browse', () => {
  it('leads to all seven places, and every place leads back', async () => {
    const front = render(<BrowsePage />)
    const places = screen.getAllByRole('link').filter((link) => /^#\/browse\/\w+$/.test(link.getAttribute('href') ?? '')).map((link) => link.textContent)
    expect(places).toEqual(['Guides', 'Cases', 'Maps', 'Words', 'Saved solves', 'Study a solve', 'Edit a reconstruction'])
    front.unmount()
    render(<BrowsePage tab="words" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Words' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse' })).toHaveAttribute('href', '#/browse')
  })

  it('opens a case of every set by its address, without its number', async () => {
    for (const set of CASE_SETS) {
      const record = casesIn(set).at(-1)!
      const view = render(<BrowsePage tab="cases" item={record.id} />)
      expect(await screen.findByRole('heading', { level: 1, name: caseHeading(record) }, LONG)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Drill this case' })).toBeInTheDocument()
      expect(view.container.innerHTML.replace(/href="[^"]*"/g, '')).not.toMatch(NUMBERED)
      view.unmount()
    }
  }, 60_000)

  it('is honest about addresses that lead nowhere', async () => {
    const lost = render(<BrowsePage tab="cases" item="oll-99" />)
    expect(await screen.findByRole('heading', { level: 1, name: 'No such case' })).toBeInTheDocument()
    lost.unmount()
    render(<BrowsePage tab="guides" item="nothing" />)
    expect(screen.getByRole('heading', { level: 1, name: 'No such guide' })).toBeInTheDocument()
  })

  it('lists a short set by group and a long one group first', async () => {
    const short = render(<BrowsePage tab="cases" item={placeItem('PLL')} />)
    expect(screen.getByRole('link', { name: 'T perm' })).toHaveAttribute('href', '#/browse/cases/pll-t')
    short.unmount()
    render(<BrowsePage tab="cases" item={placeItem('ZBLL')} />)
    expect(screen.getByRole('heading', { name: 'Choose a group' })).toBeInTheDocument()
    expect(screen.getAllByRole('link').filter((link) => link.getAttribute('href')?.includes('set-zbll~'))).toHaveLength(40)
  })

  it('plays a case one turn at a time and back', async () => {
    render(<BrowsePage tab="cases" item="oll-27" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Next move: Sune' }, LONG))
    expect(screen.getByRole('img', { name: 'Sune, after 1 of 7 turns' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start again: Sune' }))
    expect(screen.getByRole('img', { name: 'Sune, after 0 of 7 turns' })).toBeInTheDocument()
  }, 20_000)

  it('searches cases by turns and keeps the search in the address', async () => {
    render(<BrowsePage />)
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 't perm' } })
    const found = await screen.findByRole('list', { name: 'Cases found' }, LONG)
    expect(within(found).getByRole('link', { name: 'T perm' })).toHaveAttribute('href', '#/browse/cases/pll-t')
    expect(window.location.hash).toBe('#/browse/find/t%20perm')
    cleanup()
    render(<BrowsePage tab="find" item="t%20perm" />)
    expect(screen.getByRole('searchbox')).toHaveValue('t perm')
  }, 30_000)

  it('says nothing about a reader without solves, and lists the guides by topic', async () => {
    const front = render(<BrowsePage />)
    if (GUIDES.length) expect(await screen.findByRole('link', { name: /^Start here: / }, LONG)).toBeInTheDocument()
    front.unmount()
    render(<BrowsePage tab="guides" />)
    for (const topic of TOPICS.filter((entry) => guidesIn(entry.id).length)) expect(screen.getByRole('heading', { name: topic.title })).toBeInTheDocument()
    for (const guide of GUIDES) expect(screen.getByRole('link', { name: guide.title })).toBeInTheDocument()
  }, 20_000)

  it('opens every guide and every case picture in it', async () => {
    for (const guide of GUIDES) {
      const view = render(<BrowsePage tab="guides" item={guide.id} />)
      expect(screen.getByRole('heading', { level: 1, name: guide.title })).toBeInTheDocument()
      const cases = guide.blocks.flatMap((block) => (block.kind === 'cases' ? block.cases : []))
      expect(cases.filter((entry) => !findCase(entry.id))).toEqual([])
      expect(screen.queryAllByTestId('cube-3d')).toHaveLength(0)
      view.unmount()
    }
  }, 60_000)

  it('keeps at most two cubes alive on a guide', async () => {
    const guide = GUIDES.find((entry) => entry.blocks.reduce((sum, block) => sum + (block.kind === 'compare' ? 2 : block.kind === 'play' ? 1 : 0), 0) > 2)
    if (!guide) return
    render(<BrowsePage tab="guides" item={guide.id} />)
    for (const button of screen.getAllByRole('button', { name: /^Next move:/ })) fireEvent.click(button)
    await waitFor(() => expect(screen.getAllByTestId('cube-3d')).toHaveLength(2))
  })

  it('links every word to itself', () => {
    render(<BrowsePage tab="words" item={WORDS[0]?.id} />)
    for (const word of WORDS) expect(screen.getByRole('link', { name: word.word, hidden: true })).toHaveAttribute('href', `#/browse/words/${word.id}`)
  })
})
