// Ô trả lời trên dashboard: chọn một phương án (hoặc "Phương án khác" kèm góp ý) rồi bấm Gửi.
// Câu trả lời lưu vào dữ liệu của artifact (db, bộ "answers"), sau đó gọi lượt cập nhật
// của dự án (Claude Code Remote · fire_trigger) để chuyển câu trả lời về GitHub
// (nhánh claude/approvals). PM ở máy chờ bằng scripts/approvals/wait.sh.
import {useEffect, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Badge} from '@astryxdesign/core/Badge';
import {TextArea} from '@astryxdesign/core/TextArea';
import {SelectableCardGroup} from '@astryxdesign/core/SelectableCardGroup';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';

export const TRIGGER_ID = 'trig_01PHbaF35oaPYvmPjYxPmHuA';
const SERVER = 'Claude Code Remote';
export const OTHER = 'khac';

export type Choice = {key: string; label: string; detail?: string};
type Sent = {option: string; label: string; note?: string; at: string; round?: number};

type Doc = {exists: boolean; data: () => Sent};
type QSnap = {docs: {id: string; data: () => Sent & {key?: string; title?: string}}[]};
type Db = {collection: (p: string) => {onSnapshot: (cb: (s: QSnap) => void, err?: (e: unknown) => void) => () => void}; doc: (p: string) => {set: (d: unknown) => Promise<void>; onSnapshot: (cb: (s: Doc) => void, err?: (e: unknown) => void) => () => void}};
type Mcp = {callTool: (s: string, t: string, i?: unknown) => Promise<unknown>};
type ClaudeRt = {use: (n: string) => Promise<unknown>};
const rt = () => (window as unknown as {claude?: ClaudeRt}).claude;

let dbP: Promise<Db | null> | null = null;
const getDb = () => (dbP ||= (rt()?.use('db') as Promise<Db | null> | undefined)?.catch(() => null) ?? Promise.resolve(null));
const getMcp = async () => ((await rt()?.use('mcp').catch(() => null)) as Mcp | null) ?? null;

const ERR: Record<string, string> = {
  server_not_connected: 'Chưa kết nối Claude Code Remote trong claude.ai, nên chưa báo được cho đội. Câu trả lời đã lưu; lượt cập nhật mỗi giờ sẽ nhận.',
  needs_reauth: 'Cần kết nối lại Claude Code Remote trong cài đặt claude.ai. Câu trả lời đã lưu; lượt cập nhật mỗi giờ sẽ nhận.',
  approval_required: 'Cần bạn cho phép trang gọi lượt cập nhật. Câu trả lời đã lưu; bấm Gửi lại để cho phép, hoặc chờ lượt mỗi giờ.',
  not_in_manifest: 'Trang chưa được phép gọi lượt cập nhật. Câu trả lời đã lưu; lượt cập nhật mỗi giờ sẽ nhận.',
};

export type SentItem = Sent & {key: string; title?: string};

// Mọi câu trả lời đã gửi (đọc trực tiếp từ dữ liệu của trang): mục đã gửi chuyển vào kho lưu trữ ngay.
export function useSentAnswers(): Record<string, SentItem> {
  const [map, setMap] = useState<Record<string, SentItem>>({});
  useEffect(() => {
    let off: (() => void) | undefined; let alive = true;
    getDb().then(db => {
      if (!alive || !db) return;
      off = db.collection('answers').onSnapshot(s => {
        const m: Record<string, SentItem> = {};
        for (const d of s.docs) { const v = d.data(); m[d.id] = {...v, key: v.key ?? d.id}; }
        setMap(m);
      }, () => {});
    });
    return () => { alive = false; off?.(); };
  }, []);
  return map;
}

export function AnswerBox({k, title, round = 1, options, recommended, answered}: {
  k: string; title: string; round?: number; options: Choice[]; recommended?: string | null; answered?: Sent | null;
}) {
  const [choice, setChoice] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{tone: 'ok' | 'warn' | 'err'; text: string} | null>(null);
  const [sent, setSent] = useState<Sent | null>(answered ?? null);
  const [canSend, setCanSend] = useState<boolean | null>(null);

  useEffect(() => {
    let off: (() => void) | undefined; let alive = true;
    getDb().then(db => {
      if (!alive) return;
      setCanSend(!!db);
      if (!db) return;
      off = db.doc('answers/' + k).onSnapshot(s => {
        if (s.exists) { const d = s.data(); if ((d.round ?? 1) >= round) setSent({...d}); }
      }, () => {});
    });
    return () => { alive = false; off?.(); };
  }, [k, round]);

  if (sent) {
    return (
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Badge variant="success" label="Đã gửi" />
        <Text>{sent.option === OTHER ? `Phương án khác${sent.note ? ': ' + sent.note : ''}` : sent.option.length <= 2 ? `${sent.option} · ${sent.label}` : sent.label}</Text>
        {msg ? <Text type="supporting" color="secondary">{msg.text}</Text> : null}
      </HStack>
    );
  }

  const send = async () => {
    if (!choice) return;
    const db = await getDb();
    if (!db) { setMsg({tone: 'err', text: 'Trang chưa lưu được dữ liệu ở chế độ xem này. Mở dashboard trong claude.ai rồi thử lại.'}); return; }
    setBusy(true); setMsg(null);
    const opt = options.find(o => o.key === choice);
    const rec: Sent = {option: choice, label: choice === OTHER ? 'Phương án khác' : opt?.label ?? choice, note: note.trim(), at: new Date().toISOString(), round};
    try {
      await db.doc('answers/' + k).set({key: k, title, ...rec});
    } catch {
      setBusy(false); setMsg({tone: 'err', text: 'Chưa lưu được câu trả lời. Thử lại sau ít phút.'}); return;
    }
    let text = 'Đã gửi. Đội nhận câu trả lời trong vài phút.';
    let tone: 'ok' | 'warn' = 'ok';
    const mcp = await getMcp();
    if (!mcp) { text = 'Đã lưu. Lượt cập nhật mỗi giờ sẽ chuyển cho đội.'; tone = 'warn'; }
    else {
      try { await mcp.callTool(SERVER, 'fire_trigger', {trigger_id: TRIGGER_ID}); }
      catch (e) { const c = (e as {code?: string}).code ?? ''; text = ERR[c] ?? 'Đã lưu. Chưa gọi được lượt cập nhật ngay; lượt mỗi giờ sẽ chuyển cho đội.'; tone = 'warn'; }
    }
    setBusy(false); setMsg({tone, text}); setSent(rec);
  };

  // Khóa ngắn (A, B, C) hiện trước nhãn; khóa dài (chay-het) chỉ để máy đọc.
  const name = (o: Choice) => (o.key.length <= 2 ? `${o.key} · ${o.label}` : o.label);
  const all: Choice[] = [...options, {key: OTHER, label: 'Phương án khác', detail: 'Ghi góp ý; PM sẽ hỏi lại bạn trước khi làm.'}];
  return (
    <VStack gap={3}>
      <SelectableCardGroup label="Bạn chọn" value={choice} onChange={(v: string) => setChoice(v)}>
        {all.map(o => (
          <SelectableCard key={o.key} value={o.key} label={name(o)} padding={3}
            variant={o.key === recommended ? 'orange' : 'default'}>
            <VStack gap={1}>
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Text weight="semibold">{name(o)}</Text>
                {o.key === recommended ? <Badge variant="orange" label="Đề xuất" /> : null}
              </HStack>
              {o.detail ? <Text type="supporting" color="secondary">{o.detail}</Text> : null}
            </VStack>
          </SelectableCard>
        ))}
      </SelectableCardGroup>
      {choice === OTHER ? (
        <TextArea label="Góp ý cho phương án khác" value={note} onChange={v => setNote(v)} rows={3}
          placeholder="Bạn muốn khác ở đâu? Để trống thì PM sẽ hỏi lại." />
      ) : null}
      <HStack gap={3} vAlign="center" wrap="wrap">
        <Button label="Gửi" variant="primary" onClick={send} isLoading={busy} isDisabled={!choice || canSend === false} />
        {canSend === false ? <Text type="supporting" color="secondary">Mở dashboard trong claude.ai để gửi.</Text> : null}
        {msg ? <Text type="supporting" color={msg.tone === 'err' ? 'secondary' : 'secondary'}>{msg.text}</Text> : null}
      </HStack>
    </VStack>
  );
}
