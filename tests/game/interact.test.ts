import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../src/core/data/regions';
import { commandFor, findInteractable } from '../../src/game/interact';

const loi = REGIONS['loi-re']!;
const tram = REGIONS['tram-giao-gioi']!;

describe('findInteractable', () => {
  it('không có gì ở xa', () => {
    expect(findInteractable(loi, { x: 20, z: 35 })).toBeNull();
  });
  it('dấu chưa nhận và đã nhận', () => {
    const near = { x: 18, z: 45 };
    expect(findInteractable(loi, near)?.hint).toBe('E · Xem dấu');
    expect(findInteractable(loi, near, ['rain-trail-01'])?.hint).toBe('E · Xem lại dấu');
  });
  it('biên radius + reach', () => {
    expect(findInteractable(loi, { x: 18, z: 47 + 4 })?.interactable.id).toBe('rain-trail-01');
    expect(findInteractable(loi, { x: 18, z: 47 + 4.1 })).toBeNull();
  });
  it('cổng ghi tên vùng đích', () => {
    expect(findInteractable(tram, { x: 15, z: 3 })?.hint).toBe('E · Đi tới Lối Rễ');
    expect(findInteractable(loi, { x: 20, z: 57 })?.hint).toBe('E · Đi tới Trạm Giao Giới');
  });
  it('chọn cái gần nhất', () => {
    const f = findInteractable(tram, { x: 20, z: 18 });
    expect(f?.interactable.id).toBe('diep');
    expect(f?.hint).toBe('E · Nói chuyện'); // T-040
  });
});

describe('commandFor', () => {
  it('clue và gate có lệnh, loại khác null', () => {
    const get = (r: typeof loi, id: string) => r.interactables.find((i) => i.id === id)!;
    expect(commandFor(get(loi, 'rain-trail-01'))).toEqual({ kind: 'InspectClue', clueId: 'rain-trail-01' });
    expect(commandFor(get(loi, 'cong-tram'))).toEqual({ kind: 'UseGate', gateId: 'cong-tram' });
    expect(commandFor(get(loi, 'gap-nam-o'))).toBeNull();
    expect(commandFor(get(tram, 'diep'))).toEqual({ kind: 'TalkToNpc', npcId: 'diep' });
    expect(commandFor(get(tram, 'ban-cham-pet'))).toBeNull();
  });
});
