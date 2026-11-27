// The art-and-audio "Unified scale" scenarios, measured from the model files.
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { modelSize } from './glbBounds'
import { modelDef, type ModelRef } from './manifest'

const publicDir = path.resolve(__dirname, '../../public')
const size = (ref: ModelRef) => modelSize(ref, publicDir)
const length = (ref: ModelRef) => Math.max(size(ref).x, size(ref).z)
const width = (ref: ModelRef) => Math.min(size(ref).x, size(ref).z)

const character = size('characterMaleA').y
const house = size('houseA').y

describe('unified scale', () => {
  it('a character is about two-thirds the height of a one-storey house', () => {
    expect(character / house).toBeGreaterThan(0.5)
    expect(character / house).toBeLessThan(0.75)
  })

  it('a car is about as tall as a character and about two tiles long', () => {
    for (const car of ['car/sedan', 'car/van', 'car/taxi'] as const) {
      expect(size(car).y / character, car).toBeGreaterThan(0.75)
      expect(size(car).y / character, car).toBeLessThan(1.2)
      expect(length(car), car).toBeGreaterThan(1.6)
      expect(length(car), car).toBeLessThan(2.4)
    }
  })

  it('a locomotive is taller than a car and no taller than a house', () => {
    for (const train of ['train/train-locomotive-a', 'train/train-locomotive-passenger-a', 'train/train-electric-city-a'] as const) {
      expect(size(train).y, train).toBeGreaterThan(size('car/sedan').y)
      expect(size(train).y, train).toBeLessThanOrEqual(house)
    }
  })

  it('a chair is shorter than a character', () => {
    expect(size('furniture/chair').y).toBeLessThan(character)
  })

  it('food is narrower than half a tile', () => {
    for (const food of ['food/bread', 'food/apple', 'food/pie', 'food/cake', 'food/pizza', 'food/fish', 'food/loaf-baguette'] as const) {
      expect(length(food), food).toBeLessThan(0.5)
    }
  })

  it('a stall covers 2x2 tiles and is taller than a character', () => {
    for (const stall of ['coaster/stall-food', 'coaster/stall-drinks', 'coaster/stall-information', 'coaster/stall-toilets'] as const) {
      expect(modelDef(stall).footprint, stall).toEqual([2, 2])
      expect(size(stall).x, stall).toBeGreaterThan(1.9)
      expect(size(stall).x, stall).toBeLessThan(2.1)
      // the awning may overhang the front by up to half a tile
      expect(size(stall).z, stall).toBeGreaterThanOrEqual(2)
      expect(size(stall).z, stall).toBeLessThanOrEqual(2.5)
      expect(size(stall).y, stall).toBeGreaterThan(character)
    }
  })

  it('a small fishing boat is two to three tiles long', () => {
    expect(length('watercraft/boat-fishing-small')).toBeGreaterThanOrEqual(2)
    expect(length('watercraft/boat-fishing-small')).toBeLessThanOrEqual(3)
  })

  it('a straight track piece is one tile wide', () => {
    for (const track of ['train/track', 'train/railroad-straight'] as const) expect(width(track), track).toBeCloseTo(1, 2)
  })
})
