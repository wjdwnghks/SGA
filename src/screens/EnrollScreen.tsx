import { useState } from 'react';
import { FolderPlus, Plus, Sparkles, Trash2 } from 'lucide-react';
import { CURRENT_USER_ID, supabase } from '../lib/supabase';

interface EnrollScreenProps {
  onEnrolled: () => void;
  showToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const CATEGORIES = [
  '디자인·영상편집',
  '코딩·IT',
  '외국어·회화',
  '문서·자소서',
  '기타',
] as const;

const LEVELS = ['입문/기초 도움', '과제/실습 수준', '실전 퀄리티'] as const;

const TIME_OPTIONS = [
  '월 저녁',
  '화 저녁',
  '수 저녁',
  '목 저녁',
  '금 오후',
  '주말 오후',
] as const;

const TP_OPTIONS = [1.0, 1.5, 2.0, 3.0] as const;
const HOUR_OPTIONS = [0.5, 1.0, 1.5, 2.0, 3.0] as const;

interface DraftPortfolio {
  title: string;
  link_url: string;
}

function buildUpcomingSlotIso(label: string, index: number): string {
  const now = new Date();
  const targetDayMap: Record<string, number> = {
    '월 저녁': 1,
    '화 저녁': 2,
    '수 저녁': 3,
    '목 저녁': 4,
    '금 오후': 5,
    '주말 오후': 6,
  };
  const targetDay = targetDayMap[label] ?? ((now.getDay() + index + 1) % 7);
  const diff = (targetDay - now.getDay() + 7) % 7 || 7;
  const slotDate = new Date(now);
  slotDate.setDate(now.getDate() + diff);
  slotDate.setHours(label.includes('오후') ? 15 : 19, 0, 0, 0);
  return slotDate.toISOString();
}

export function EnrollScreen({ onEnrolled, showToast }: EnrollScreenProps) {
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [level, setLevel] = useState<string>(LEVELS[1]);
  const [tpOnly, setTpOnly] = useState(false);
  const [wantedTalent, setWantedTalent] = useState('');
  const [tpPrice, setTpPrice] = useState<number>(2.0);
  const [estimatedHours, setEstimatedHours] = useState<number>(1.5);
  const [deliverableCount, setDeliverableCount] = useState<number>(1);
  const [revisionCount, setRevisionCount] = useState<number>(1);
  const [availableTimes, setAvailableTimes] = useState<string[]>(['화 저녁', '목 저녁']);

  const [portfolioTitle, setPortfolioTitle] = useState('');
  const [portfolioLink, setPortfolioLink] = useState('');
  const [portfolios, setPortfolios] = useState<DraftPortfolio[]>([]);
  const [submitting, setSubmitting] = useState(false);

  function toggleTime(t: string) {
    setAvailableTimes((prev) =>
      prev.includes(t) ? prev.filter((item) => item !== t) : [...prev, t]
    );
  }

  function handleAddPortfolio() {
    const trimmed = portfolioTitle.trim();
    if (!trimmed) {
      showToast('info', '포트폴리오 제목을 입력해 주세요.');
      return;
    }
    setPortfolios((prev) => [
      ...prev,
      { title: trimmed, link_url: portfolioLink.trim() },
    ]);
    setPortfolioTitle('');
    setPortfolioLink('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      showToast('info', '재능 제목을 입력해 주세요.');
      return;
    }
    if (!tpOnly && !wantedTalent.trim()) {
      showToast('info', '받고 싶은 재능을 입력하거나 TP 전용을 선택해 주세요.');
      return;
    }
    if (availableTimes.length === 0) {
      showToast('info', '가능한 시간대를 1개 이상 선택해 주세요.');
      return;
    }

    setSubmitting(true);
    try {
      const { data: insertedTalent, error: talentError } = await supabase
        .from('talents')
        .insert({
          owner_id: CURRENT_USER_ID,
          category,
          title: cleanTitle,
          level,
          wanted_talent: tpOnly ? null : wantedTalent.trim(),
          tp_price: tpPrice,
          estimated_hours: estimatedHours,
          deliverable_count: deliverableCount,
          revision_count: revisionCount,
          tp_only: tpOnly,
          available_times: availableTimes,
          status: 'open',
        })
        .select()
        .single();

      if (talentError) throw talentError;
      if (!insertedTalent) throw new Error('재능 등록 결과를 확인하지 못했어요.');

      const slotRows = availableTimes.map((timeLabel, idx) => ({
        talent_id: insertedTalent.id,
        slot_at: buildUpcomingSlotIso(timeLabel, idx),
        capacity: 2,
        booked_count: 0,
      }));

      if (slotRows.length > 0) {
        const { error: slotsError } = await supabase
          .from('talent_slots')
          .insert(slotRows);
        if (slotsError) throw slotsError;
      }

      const pendingPortfolios = [...portfolios];
      if (portfolioTitle.trim()) {
        pendingPortfolios.push({
          title: portfolioTitle.trim(),
          link_url: portfolioLink.trim(),
        });
      }

      if (pendingPortfolios.length > 0) {
        const { error: portfolioError } = await supabase
          .from('portfolio_items')
          .insert(
            pendingPortfolios.map((item) => ({
              profile_id: CURRENT_USER_ID,
              talent_id: insertedTalent.id,
              title: item.title,
              link_url: item.link_url || null,
              image_url: null,
            }))
          );
        if (portfolioError) throw portfolioError;
      }

      showToast('success', '재능이 등록되어 홈 피드에 즉시 반영되었어요!');
      onEnrolled();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : '재능 등록 중 오류가 발생했어요.';
      showToast('error', msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#F7F7FB]">
      <header className="shrink-0 h-14 px-4 bg-white border-b border-zinc-200/70 flex items-center justify-between">
        <h1 className="text-[17px] font-bold text-zinc-900">재능 등록</h1>
        <span className="text-xs font-semibold text-[#6D5DFB] flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5" />
          실시간 매칭 등록
        </span>
      </header>

      <form
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-4 pb-6"
      >
        {/* Category & Title */}
        <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-3">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-2">
              카테고리
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`h-9 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    category === cat
                      ? 'bg-[#6D5DFB] border-[#6D5DFB] text-white'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="talent-title"
              className="block text-xs font-bold text-zinc-700 mb-1.5"
            >
              재능 제목
            </label>
            <input
              id="talent-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 팀플 발표 PPT 10장 깔끔하게 디자인해드려요"
              className="w-full h-11 px-3.5 rounded-xl bg-zinc-50 border border-zinc-200 text-[13px] focus:outline-none focus:border-[#6D5DFB]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-2">
              재능 수준
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {LEVELS.map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setLevel(lv)}
                  className={`h-9 px-2 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                    level === lv
                      ? 'bg-zinc-900 border-zinc-900 text-white'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                  }`}
                >
                  {lv}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Exchange Terms & TP */}
        <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-zinc-900">TP(타임포인트)로만 받기</p>
              <p className="text-[11px] text-zinc-500">
                1:1 재능 맞교환 대신 포인트로만 수락해요
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={tpOnly}
              onClick={() => setTpOnly((v) => !v)}
              className={`w-12 h-7 rounded-full transition-colors p-1 cursor-pointer ${
                tpOnly ? 'bg-[#6D5DFB]' : 'bg-zinc-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  tpOnly ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {!tpOnly && (
            <div>
              <label
                htmlFor="wanted-talent"
                className="block text-xs font-bold text-zinc-700 mb-1.5"
              >
                받고 싶은 재능
              </label>
              <input
                id="wanted-talent"
                type="text"
                value={wantedTalent}
                onChange={(e) => setWantedTalent(e.target.value)}
                placeholder="예: 영어 회화 60분 또는 영상 컷편집"
                className="w-full h-11 px-3.5 rounded-xl bg-zinc-50 border border-zinc-200 text-[13px] focus:outline-none focus:border-[#6D5DFB]"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                TP 가치 설정
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {TP_OPTIONS.map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setTpPrice(tp)}
                    className={`h-9 rounded-xl text-xs font-bold border tabular-nums cursor-pointer ${
                      tpPrice === tp
                        ? 'bg-[#6D5DFB]/12 border-[#6D5DFB] text-[#6D5DFB]'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                    }`}
                  >
                    {tp.toFixed(1)} TP
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                예상 소요 시간
              </label>
              <div className="grid grid-cols-3 gap-1">
                {HOUR_OPTIONS.slice(0, 3).map((hr) => (
                  <button
                    key={hr}
                    type="button"
                    onClick={() => setEstimatedHours(hr)}
                    className={`h-9 rounded-xl text-[11px] font-bold border tabular-nums cursor-pointer ${
                      estimatedHours === hr
                        ? 'bg-zinc-900 border-zinc-900 text-white'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                    }`}
                  >
                    {hr}h
                  </button>
                ))}
                {HOUR_OPTIONS.slice(3).map((hr) => (
                  <button
                    key={hr}
                    type="button"
                    onClick={() => setEstimatedHours(hr)}
                    className={`h-9 rounded-xl text-[11px] font-bold border tabular-nums cursor-pointer ${
                      estimatedHours === hr
                        ? 'bg-zinc-900 border-zinc-900 text-white'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                    }`}
                  >
                    {hr}h
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-xl bg-[#F7F7FB] px-3 py-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-600">결과물</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDeliverableCount((c) => Math.max(1, c - 1))
                  }
                  className="w-7 h-7 rounded-lg bg-white border border-zinc-200 text-xs font-bold cursor-pointer"
                >
                  -
                </button>
                <span className="text-xs font-bold tabular-nums">
                  {deliverableCount}건
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDeliverableCount((c) => Math.min(5, c + 1))
                  }
                  className="w-7 h-7 rounded-lg bg-white border border-zinc-200 text-xs font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-[#F7F7FB] px-3 py-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-600">수정</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRevisionCount((c) => Math.max(0, c - 1))}
                  className="w-7 h-7 rounded-lg bg-white border border-zinc-200 text-xs font-bold cursor-pointer"
                >
                  -
                </button>
                <span className="text-xs font-bold tabular-nums">
                  {revisionCount}회
                </span>
                <button
                  type="button"
                  onClick={() => setRevisionCount((c) => Math.min(3, c + 1))}
                  className="w-7 h-7 rounded-lg bg-white border border-zinc-200 text-xs font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Available Times */}
        <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-2.5">
          <p className="text-xs font-bold text-zinc-700">가능한 시간대 (복수 선택)</p>
          <div className="flex flex-wrap gap-2">
            {TIME_OPTIONS.map((t) => {
              const active = availableTimes.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleTime(t)}
                  className={`h-9 px-3.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#20C997] border-[#20C997] text-white'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </section>

        {/* Portfolio Attachment */}
        <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-3">
          <div className="flex items-center gap-1.5">
            <FolderPlus className="w-4 h-4 text-[#6D5DFB]" />
            <h2 className="text-xs font-bold text-zinc-800">
              포트폴리오 첨부 (선택)
            </h2>
          </div>

          <div className="space-y-2">
            <input
              type="text"
              value={portfolioTitle}
              onChange={(e) => setPortfolioTitle(e.target.value)}
              placeholder="작업물 제목 (예: 마케팅 원론 발표 PPT)"
              className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:outline-none focus:border-[#6D5DFB]"
            />
            <div className="flex gap-2">
              <input
                type="url"
                value={portfolioLink}
                onChange={(e) => setPortfolioLink(e.target.value)}
                placeholder="참고 링크 URL (선택)"
                className="flex-1 h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:outline-none focus:border-[#6D5DFB]"
              />
              <button
                type="button"
                onClick={handleAddPortfolio}
                className="h-10 px-3 rounded-xl bg-zinc-900 text-white text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                추가
              </button>
            </div>
          </div>

          {portfolios.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {portfolios.map((item, idx) => (
                <div
                  key={`${item.title}-${idx}`}
                  className="rounded-xl bg-[#F7F7FB] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-zinc-900 truncate">{item.title}</p>
                    {item.link_url && (
                      <p className="text-[11px] text-zinc-500 truncate">
                        {item.link_url}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPortfolios((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="p-1 text-zinc-400 hover:text-rose-500 cursor-pointer"
                    aria-label="삭제"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-12 rounded-2xl bg-[#6D5DFB] hover:bg-[#5D4CEB] disabled:bg-zinc-300 text-white font-bold text-[15px] shadow-sm transition-colors cursor-pointer"
        >
          {submitting ? '등록 중...' : '재능 등록하고 매칭 시작하기'}
        </button>
      </form>
    </div>
  );
}
