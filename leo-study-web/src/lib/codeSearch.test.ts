import assert from 'node:assert/strict'
import test from 'node:test'
import { codeMatcher, qualifiedCodeSet } from './codeSearch.ts'

const codes = [
  { codeSet: 'penal', sectionNumber: 'PC 242', title: 'Battery' },
  { codeSet: 'vehicle', sectionNumber: 'VC 23152(a)', title: 'Driving under the influence' },
  { codeSet: 'hs', sectionNumber: 'H&S 11351.5', title: 'Possession for sale' },
  { codeSet: 'penal', sectionNumber: 'PC 23152', title: 'Sample' },
] as const

test('common section names and abbreviations return the same library and launcher results', () => {
  for (const query of ['PC242', 'pc  242', 'P.C. 242', 'CaliforniA Penal Code § 242', 'Penal 242', '242', 'battery']) {
    assert.deepEqual(codes.filter(codeMatcher(query)), [codes[0]], query)
  }
  for (const query of ['vc23152', 'Vehicle 23152', 'cvc 23152 (a)', 'vehicle code 23152(a)']) {
    assert.deepEqual(codes.filter(codeMatcher(query)), [codes[1]], query)
  }
  for (const query of ['hs11351.5', 'HSC 11351.5', 'H&S 11351.5', 'Health and Safety Code 11351.5']) {
    assert.deepEqual(codes.filter(codeMatcher(query)), [codes[2]], query)
  }
})

test('filters retain titles, code sets, subsections and empty searches', () => {
  assert.deepEqual(codes.filter(codeMatcher('')), codes)
  assert.deepEqual(codes.filter(codeMatcher('penal')), [codes[0], codes[3]])
  assert.deepEqual(codes.filter(codeMatcher('under the influence')), [codes[1]])
  assert.deepEqual(codes.filter(codeMatcher('VC 23152(b)')), [])
  assert.deepEqual(codes.filter(codeMatcher('H&S 113515')), [])
})

test('only numbered code searches switch a conflicting subject filter', () => {
  assert.equal(qualifiedCodeSet('PC242'), 'penal')
  assert.equal(qualifiedCodeSet('Vehicle Code §23152'), 'vehicle')
  assert.equal(qualifiedCodeSet('Health and Safety 11351.5'), 'hs')
  assert.equal(qualifiedCodeSet('vehicle theft'), null)
  assert.equal(qualifiedCodeSet('242'), null)
})
