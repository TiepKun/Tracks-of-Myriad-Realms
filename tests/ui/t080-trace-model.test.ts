import { describe, expect, it } from 'vitest';
import type { GameState, PetInstance, TraceState } from '../../src/core/state/types';
import { daiModel, ketDemoModel, mapModel, mapNodeLine, NHAN_RECORDING, NOTE_TICKET, visitedNodes } from '../../src/ui/trace-model';
import { loan, stateWith } from '../helpers/t039';

const trace = (over: Partial<TraceState> = {}): TraceState => ({
  id: 'san-cu-la-ban', speciesId: 'cu-la-ban', quality: 'mo', clueIds: ['cu-manh-moi-1', 'cu-manh-moi-2'], inspectedIds: [],
  encounterId: 'gap-cu-la-ban', status: 'dang-theo', ...over,
});
const withState = (tickets: number, traces: TraceState[] = [], over: Partial<GameState['persistent']> = {}): GameState =>
  stateWith([loan()], { regionId: 'tram-giao-gioi', inventory: { 'hat-mua': 0, 'khau-phan': 0, 've-do-vet': tickets }, traces, ...over });

describe('T-080 daiModel', () => {
  it('có vé, chưa dò: tỷ lệ 70/30 hiện trước, nút Dò vết ×1 bật, chưa có lịch sử', () => {
    const m = daiModel(withState(1));
    expect(m.cards[0]).toMatchObject({ title: 'Dấu mờ · 70%', active: false });
    expect(m.cards[1]).toMatchObject({ title: 'Dấu rõ · 30%', active: false });
    expect(m.ticketLine).toBe('Vé Dò Vết × 1');
    expect(m.button).toEqual({ kind: 'do-vet', label: 'Dò vết ×1', enabled: true, why: '' });
    expect(m.history).toBeNull();
    expect(NOTE_TICKET).toContain('vẫn phải tự tìm, đánh thắng và thuần hóa');
  });
  it('hết vé: nút tắt kèm lý do', () => {
    const m = daiModel(withState(0));
    expect(m.button).toMatchObject({ kind: 'het-ve', enabled: false });
    expect(m.button.why).toMatch(/Hết Vé Dò Vết/);
  });
  it('hết vé theo cờ: chưa nâng cấp thì nêu điều kiện; đã nâng cấp mà chưa nhận vé thì bảo gặp Diệp', () => {
    expect(daiModel(withState(0)).button.why).toBe('Hết Vé Dò Vết. Diệp sẽ trao vé khi bạn nâng Nấm Ô lần đầu.');
    const m = daiModel(withState(0, [], { flags: ['da-nang-cap-dau'] }));
    expect(m.button).toMatchObject({ kind: 'het-ve', enabled: false });
    expect(m.button.why).toBe('Hết Vé Dò Vết. Gặp Diệp để nhận vé.');
    expect(m.button.why).not.toContain('nâng Nấm Ô lần đầu');
  });
  it('hết vé, đã nâng cấp và đã nhận vé: không bảo gặp Diệp', () => {
    const m = daiModel(withState(0, [], { flags: ['da-nang-cap-dau'], claimedRewardIds: ['nang-cap-dau-ve-do-vet'] }));
    expect(m.button.why).toBe('Hết Vé Dò Vết.');
  });
  it('đang theo dấu mờ: Xem dấu vết, thẻ mờ sáng, lịch sử ghi manh mối', () => {
    const m = daiModel(withState(0, [trace({ inspectedIds: ['cu-manh-moi-1'] })]));
    expect(m.button).toMatchObject({ kind: 'xem-dau', label: 'Xem dấu vết', enabled: true });
    expect(m.cards[0].active).toBe(true);
    expect(m.cards[1].active).toBe(false);
    expect(m.history).toBe('Dấu mờ · Cú La Bàn · Bãi Đá Chỉ Phương · Manh mối 1/2');
  });
  it('dấu rõ: thẻ rõ sáng; hoàn thành: nút tắt, lịch sử đã hoàn thành', () => {
    const ro = daiModel(withState(0, [trace({ quality: 'ro', clueIds: [], status: 'mo-diem-gap' })]));
    expect(ro.cards[1].active).toBe(true);
    expect(ro.history).toContain('Điểm gặp đã ghim');
    const done = daiModel(withState(0, [trace({ status: 'xong', inspectedIds: ['cu-manh-moi-1', 'cu-manh-moi-2'] })]));
    expect(done.button).toMatchObject({ kind: 'hoan-thanh', label: 'Dấu đã hoàn thành', enabled: false });
    expect(done.history).toBe('Dấu mờ · Cú La Bàn · Bãi Đá Chỉ Phương · Đã hoàn thành');
  });
});

describe('T-080 mapModel', () => {
  const FLAGS = ['nhan-bo-den', 'd03-ve-tram'];
  it('chưa có dấu vết, chưa mở luồng mưa: Mưa Ngược mờ, không vùng, không ghim', () => {
    const m = mapModel(withState(0));
    expect(m.nodes.map((n) => n.id)).toEqual(['tram', 'loi-re', 'mua-nguoc', 'bai-da', 'dai']);
    expect(m.nodes.find((n) => n.id === 'mua-nguoc')!.dim).toBe(true);
    expect(m.nodes.find((n) => n.id === 'tram')!.here).toBe(true);
    expect(m.zone).toBeNull();
    expect(m.pin).toBeNull();
    expect(m.edges.some((e) => e.dim)).toBe(true);
  });
  it('dấu mờ: vùng quanh Bãi Đá với Manh mối x/2; đủ manh mối thì ghim điểm gặp', () => {
    const open = ['mo-luong-mua', ...FLAGS];
    const a = mapModel(withState(0, [trace({ inspectedIds: ['cu-manh-moi-1'] })], { flags: open, regionId: 'loi-re' }));
    expect(a.zone).toEqual({ around: 'bai-da', label: 'Manh mối 1/2' });
    expect(a.pin).toBeNull();
    expect(a.nodes.find((n) => n.id === 'mua-nguoc')!.dim).toBe(false);
    expect(a.nodes.find((n) => n.id === 'loi-re')!.here).toBe(true);
    const b = mapModel(withState(0, [trace({ inspectedIds: ['cu-manh-moi-1', 'cu-manh-moi-2'], status: 'mo-diem-gap' })], { flags: open }));
    expect(b.zone).toBeNull();
    expect(b.pin).toEqual({ at: 'bai-da', label: 'Điểm gặp' });
  });
  it('dấu rõ ghim ngay; vùng Bãi Đá đặt dấu "bạn ở đây"', () => {
    const m = mapModel(withState(0, [trace({ quality: 'ro', clueIds: [], status: 'mo-diem-gap' })], { regionId: 'bai-da-chi-phuong' }));
    expect(m.pin?.at).toBe('bai-da');
    expect(m.zone).toBeNull();
    expect(m.nodes.find((n) => n.id === 'bai-da')!.here).toBe(true);
  });
  it('có cờ chi-cong-xong: thêm nút Biển Treo và đường mới', () => {
    const m = mapModel(withState(0, [], { flags: [...FLAGS, 'mo-luong-mua', 'chi-cong-xong'] }));
    expect(m.bienTreo).toBe(true);
    expect(m.nodes.map((n) => n.id)).toContain('bien-treo');
    expect(m.edges.find((e) => e.to === 'bien-treo')).toMatchObject({ from: 'dai', dim: false });
    expect(mapModel(withState(0)).bienTreo).toBe(false);
  });
});

describe('T-113 vùng đã tới (suy từ bản lưu, không thêm trường)', () => {
  const AT_TRAM = { regionId: 'tram-giao-gioi', checkpointId: 'tram-giao-gioi' }; // mặc định của helper là Lối Rễ
  const visited = (over: Partial<GameState['persistent']> = {}): string[] => visitedNodes(withState(0, [], { ...AT_TRAM, ...over }).persistent);
  it('mới chơi ở Trạm: chỉ Trạm', () => {
    expect(visited()).toEqual(['tram']);
    const m = mapModel(withState(0, [], AT_TRAM));
    expect(m.nodes.filter((n) => n.visited).map((n) => n.id)).toEqual(['tram']);
    expect(m.nodes.find((n) => n.id === 'tram')).toMatchObject({ here: true, status: 'here' });
    expect(m.nodes.find((n) => n.id === 'loi-re')).toMatchObject({ visited: false, status: 'chua-toi' });
    expect(m.nodes.find((n) => n.id === 'mua-nguoc')).toMatchObject({ dim: true, status: 'chua-mo' });
  });
  it('đang ở Lối Rễ, đã xem manh mối, đã thuần hóa Nấm Ô hay mở luồng mưa: Lối Rễ đã tới', () => {
    expect(visited({ regionId: 'loi-re', checkpointId: 'loi-re' })).toEqual(['tram', 'loi-re']);
    expect(visited({ checkpointId: 'loi-re' })).toEqual(['tram', 'loi-re']); // về Trạm sau khi thua: điểm hồi còn là Lối Rễ
    expect(visited({ quest: { completedSteps: ['inspect:rain-trail-01'], openedRoutes: [] } })).toEqual(['tram', 'loi-re']);
    expect(visited({ flags: ['tamed:gap-nam-o'] })).toEqual(['tram', 'loi-re']);
    expect(visited({ flags: ['mo-luong-mua'] })).toEqual(['tram', 'loi-re']);
    expect(visited({ flags: ['nhan-bo-den'] })).toEqual(['tram']); // chỉ gặp Diệp: chưa chắc đã vào rừng
  });
  it('Bãi Đá kéo theo Lối Rễ và đường mưa; Đài và cờ Biển Treo chỉ sau Chỉ Cổng', () => {
    expect(visited({ regionId: 'bai-da-chi-phuong', checkpointId: 'bai-da-chi-phuong' })).toEqual(['tram', 'loi-re', 'mua-nguoc', 'bai-da']);
    expect(visited({ flags: ['tamed:gap-cu-la-ban'] })).toEqual(['tram', 'loi-re', 'mua-nguoc', 'bai-da']);
    expect(visited({ flags: ['mo-luong-mua', 'chi-cong-xong'] })).toEqual(['tram', 'loi-re', 'mua-nguoc', 'bai-da', 'dai']);
    const m = mapModel(withState(0, [], { ...AT_TRAM, flags: ['mo-luong-mua', 'chi-cong-xong'] }));
    expect(m.nodes.find((n) => n.id === 'bien-treo')).toMatchObject({ visited: false, status: 'chua-toi' });
  });
  it('G3: cờ bậc Gờ Đá hoặc thưởng Hạt Mưa trên gờ tính là đã tới Bãi Đá', () => {
    const want = ['tram', 'loi-re', 'mua-nguoc', 'bai-da'];
    expect(visited({ flags: ['bac:bai-da-go'] })).toEqual(want);
    expect(visited({ claimedRewardIds: ['go-da-hat-mua'] })).toEqual(want);
    expect(visited({ claimedRewardIds: [] })).toEqual(['tram']);
  });
  it('idempotent: cùng bản lưu cho cùng kết quả, không đổi bản lưu', () => {
    const st = withState(0, [], { flags: ['tamed:gap-nam-o', 'chi-cong-xong'], regionId: 'loi-re' });
    const before = JSON.stringify(st);
    expect(visitedNodes(st.persistent)).toEqual(visitedNodes(st.persistent));
    expect(JSON.stringify(st)).toBe(before);
  });
  it('mapNodeLine: tên, trạng thái và giới thiệu', () => {
    const m = mapModel(withState(0, [], { ...AT_TRAM, flags: ['mo-luong-mua'], regionId: 'loi-re' }));
    expect(mapNodeLine(m.nodes.find((n) => n.id === 'loi-re')!)).toMatch(/^Lối Rễ · Bạn ở đây\. /);
    expect(mapNodeLine(m.nodes.find((n) => n.id === 'tram')!)).toMatch(/^Trạm Giao Giới · Đã tới\. /);
    expect(mapNodeLine(m.nodes.find((n) => n.id === 'dai')!)).toMatch(/^Đài Quan Sát · Chưa tới\. /);
  });
});

describe('T-081 ketDemoModel', () => {
  it('liệt kê pet đã thuần hóa, bỏ pet mượn; có lời Nhạn đúng GDD', () => {
    const cu: PetInstance = { uid: 'pet:gap-cu-la-ban', speciesId: 'cu-la-ban', level: 1, hp: 36, bond: 0, isLoan: false };
    const m = ketDemoModel(stateWith([loan(), cu]));
    expect(m.pets).toEqual(['Cú La Bàn · Lv. 1']);
    expect(m.gate).toContain('Biển Treo');
    expect(NHAN_RECORDING).toBe('Nếu ai tìm được đường này, hãy qua Biển Treo. Đoàn sơ tán vẫn còn ở đây.');
  });
});
