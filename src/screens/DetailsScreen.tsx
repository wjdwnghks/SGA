import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Coins,
  Eye,
  FileCheck2,
  RefreshCw,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { CURRENT_USER_ID, supabase } from '../lib/supabase';
import {
  PortfolioItem,
  Talent,
  TalentSlot,
} from '../types/database';
import { Avatar } from '../components/Avatar';
import { DetailsSkeleton } from '../components/Skeletons';
import { formatSlotDate, formatTp } from '../utils/formatters';

interface DetailsScreenProps {
  talentId: string;
  onBack: () => void;
  onRequestCreated: (exchangeId: string) => void;
  showToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function DetailsScreen({
  talentId,
  onBack,
  onRequestCreated,
  showToast,
}: DetailsScreenProps) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [talent, setTalent] = useState<Talent | null>(null);
  const [slots, setSlots] = useState<TalentSlot[]>([]);
  const [portfolios, setPortfolios] = useState<PortfolioItem[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [selectedAvailableTime, setSelectedAvailableTime] = useState<string | null>(null);
  const [exchangeType, setExchangeType] = useState<'direct' | 'tp'>('direct');
  const [meetingMethod, setMeetingMethod] = useState<'Zoom' | '캠퍼스 대면' | '구글 밋'>('Zoom');
  const [viewerCount, setViewerCount] = useState<number>(1);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [talentRes, slotsRes] = await Promise.all([
          supabase
            .from('talents')
            .select('*, owner:profiles!owner_id(*)')
            .eq('id', talentId)
            .single(),
          supabase
            .from('talent_slots')
            .select('*')
            .eq('talent_id', talentId)
            .order('slot_at', { ascending: true }),
        ]);

        if (!active) return;
        if (talentRes.error) throw talentRes.error;
        if (slotsRes.error) throw slotsRes.error;

        const loadedTalent = talentRes.data as Talent;
        const loadedSlots = (slotsRes.data as TalentSlot[]) ?? [];

        setTalent(loadedTalent);
        setSlots(loadedSlots);
        if (loadedTalent.tp_only) {
          setExchangeType('tp');
        }

        const firstOpenSlot = loadedSlots.find(
          (s) => s.capacity - s.booked_count > 0
        );
        if (firstOpenSlot) {
          setSelectedSlotId(firstOpenSlot.id);
        } else if (loadedTalent.available_times?.length > 0) {
          setSelectedAvailableTime(loadedTalent.available_times[0]);
        }

        const portfolioRes = await supabase
          .from('portfolio_items')
          .select('*')
          .or(`talent_id.eq.${talentId},profile_id.eq.${loadedTalent.owner_id}`)
          .order('created_at', { ascending: false })
          .limit(6);

        if (!active) return;
        if (!portfolioRes.error && portfolioRes.data) {
          setPortfolios(portfolioRes.data as PortfolioItem[]);
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : '재능 상세 정보를 불러오지 못했어요.';
        showToast('error', msg);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [talentId, showToast]);

  // Supabase Realtime Presence for live viewer count
  useEffect(() => {
    const channel = supabase.channel(`talent-presence-${talentId}`, {
      config: {
        presence: {
          key: `${CURRENT_USER_ID}-${Math.random().toString(36).slice(2, 7)}`,
        },
      },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const total = Object.values(state).reduce(
          (acc, list) => acc + (Array.isArray(list) ? list.length : 1),
          0
        );
        setViewerCount(Math.max(1, total));
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: CURRENT_USER_ID,
            talent_id: talentId,
            joined_at: new Date().toISOString(),
          });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [talentId]);

  async function handleRequestExchange() {
    if (!talent || submitting) return;
    if (talent.owner_id === CURRENT_USER_ID) {
      showToast('info', '내가 등록한 재능에는 신청할 수 없어요.');
      return;
    }

    const chosenSlot = slots.find((s) => s.id === selectedSlotId) ?? null;
    if (slots.length > 0) {
      if (!chosenSlot) {
        showToast('info', '예약할 시간 슬롯을 선택해 주세요.');
        return;
      }
      if (chosenSlot.capacity - chosenSlot.booked_count <= 0) {
        showToast('error', '선택한 시간 슬롯이 마감되었어요.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const scheduledAt = chosenSlot
        ? chosenSlot.slot_at
        : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

      const { data: insertedExchange, error: insertError } = await supabase
        .from('exchange_requests')
        .insert({
          talent_id: talent.id,
          requester_id: CURRENT_USER_ID,
          owner_id: talent.owner_id,
          slot_id: chosenSlot ? chosenSlot.id : null,
          exchange_type: exchangeType,
          tp_amount: exchangeType === 'tp' ? talent.tp_price : 0,
          status: 'confirmed',
          meeting_method: meetingMethod,
          scheduled_at: scheduledAt,
          requester_done: false,
          owner_done: false,
        })
        .select()
        .single();

      if (insertError) throw insertError;
      if (!insertedExchange) throw new Error('교환 신청 생성에 실패했어요.');

      if (chosenSlot) {
        const { error: slotUpdateError } = await supabase
          .from('talent_slots')
          .update({ booked_count: chosenSlot.booked_count + 1 })
          .eq('id', chosenSlot.id);
        if (slotUpdateError) throw slotUpdateError;
      }

      // Seed interactive scope checklist items & opening message for this exchange
      await Promise.all([
        supabase.from('scope_checklist_items').insert([
          {
            exchange_id: insertedExchange.id,
            label: `${talent.title} 범위 및 자료 확인`,
            is_checked: false,
            sort_order: 1,
          },
          {
            exchange_id: insertedExchange.id,
            label: `결과물 ${talent.deliverable_count}건 · 수정 ${talent.revision_count}회 합의`,
            is_checked: false,
            sort_order: 2,
          },
          {
            exchange_id: insertedExchange.id,
            label: `예약 시간(${chosenSlot ? formatSlotDate(chosenSlot.slot_at) : selectedAvailableTime ?? '협의'}) 준수`,
            is_checked: false,
            sort_order: 3,
          },
        ]),
        supabase.from('messages').insert({
          exchange_id: insertedExchange.id,
          sender_id: CURRENT_USER_ID,
          body: `안녕하세요! '${talent.title}' ${
            chosenSlot ? formatSlotDate(chosenSlot.slot_at) : selectedAvailableTime ?? ''
          } (${meetingMethod}) 일정으로 교환 신청드렸습니다.`,
        }),
      ]);

      showToast('success', '교환 신청이 완료되어 채팅방으로 이동해요.');
      onRequestCreated(insertedExchange.id);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : '교환 신청 중 오류가 발생했어요.';
      showToast('error', msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#F7F7FB]">
      <header className="shrink-0 h-14 px-4 bg-white border-b border-zinc-200/70 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label="뒤로 가기"
          className="w-10 h-10 -ml-2 rounded-xl flex items-center justify-center text-zinc-700 hover:bg-zinc-100 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-[16px] font-bold text-zinc-900">재능 상세</h1>
        <div className="w-10" />
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {loading ? (
          <DetailsSkeleton />
        ) : !talent ? (
          <div className="p-6 text-center text-sm text-zinc-500">
            재능 정보를 찾을 수 없어요.
          </div>
        ) : (
          <div className="p-4 space-y-4 pb-6">
            {/* Live Presence Bar */}
            <div className="rounded-2xl bg-[#6D5DFB]/10 border border-[#6D5DFB]/20 px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#6D5DFB]">
              <Eye className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">
                지금 {viewerCount}명의 학우가 이 재능을 보고 있어요
              </span>
            </div>

            {/* Talent Header Card */}
            <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-3">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>
                  <strong className="text-[#6D5DFB] font-semibold">
                    {talent.category}
                  </strong>{' '}
                  · {talent.level}
                </span>
                <span className="text-[15px] font-extrabold text-[#6D5DFB] tabular-nums">
                  {formatTp(talent.tp_price)} TP
                </span>
              </div>

              <h2 className="text-[18px] font-bold text-zinc-900 leading-snug break-keep">
                {talent.title}
              </h2>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="rounded-xl bg-[#F7F7FB] p-2.5 text-center">
                  <Clock className="w-4 h-4 text-[#6D5DFB] mx-auto mb-1" />
                  <p className="text-[11px] text-zinc-500">소요 시간</p>
                  <p className="text-xs font-bold text-zinc-900 tabular-nums">
                    {talent.estimated_hours}시간
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F7FB] p-2.5 text-center">
                  <FileCheck2 className="w-4 h-4 text-[#20C997] mx-auto mb-1" />
                  <p className="text-[11px] text-zinc-500">결과물</p>
                  <p className="text-xs font-bold text-zinc-900 tabular-nums">
                    {talent.deliverable_count}건
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F7FB] p-2.5 text-center">
                  <RefreshCw className="w-4 h-4 text-zinc-600 mx-auto mb-1" />
                  <p className="text-[11px] text-zinc-500">수정 횟수</p>
                  <p className="text-xs font-bold text-zinc-900 tabular-nums">
                    {talent.revision_count}회
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-zinc-50 border border-zinc-200/70 px-3 py-2.5 flex items-center justify-between text-xs">
                <span className="text-zinc-500">희망 교환 재능</span>
                <span className="font-bold text-zinc-900">
                  {talent.tp_only
                    ? 'TP 결제 전용'
                    : talent.wanted_talent || '1:1 상호 교환'}
                </span>
              </div>
            </section>

            {/* Owner Profile Card */}
            {talent.owner && (
              <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Avatar
                      name={talent.owner.display_name}
                      avatarUrl={talent.owner.avatar_url}
                      size="md"
                      verified={talent.owner.is_verified}
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[14px] font-bold text-zinc-900">
                          {talent.owner.display_name}
                        </span>
                        {talent.owner.is_verified && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#0E9F72]">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            인증됨
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500">
                        {talent.owner.school_name} · {talent.owner.department}{' '}
                        {talent.owner.student_year}학번
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-[#6D5DFB] tabular-nums">
                      신뢰 {talent.owner.trust_score}점
                    </span>
                    <span className="block text-[11px] text-zinc-500 tabular-nums">
                      완료 {talent.owner.completed_count}건
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-zinc-600 pt-2 border-t border-zinc-100 tabular-nums">
                  <span>약속 이행률 {talent.owner.promise_rate}%</span>
                  <span>평균 응답 {talent.owner.avg_response_minutes}분</span>
                </div>
              </section>
            )}

            {/* Portfolio */}
            {portfolios.length > 0 && (
              <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-2.5">
                <h3 className="text-[14px] font-bold text-zinc-900">
                  포트폴리오 ({portfolios.length})
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {portfolios.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl bg-[#F7F7FB] p-3 border border-zinc-200/60"
                    >
                      <p className="text-xs font-bold text-zinc-900 truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                        {item.link_url || '검증된 작업 샘플'}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Time Slots Picker */}
            <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#6D5DFB]" />
                  <h3 className="text-[14px] font-bold text-zinc-900">
                    가능한 시간 슬롯 선택
                  </h3>
                </div>
                <span className="text-[11px] text-zinc-500">
                  실시간 잔여 자리 반영
                </span>
              </div>

              {slots.length > 0 ? (
                <div className="space-y-2">
                  {slots.map((slot) => {
                    const remaining = Math.max(0, slot.capacity - slot.booked_count);
                    const isClosed = remaining <= 0;
                    const isSelected = selectedSlotId === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={isClosed}
                        onClick={() => setSelectedSlotId(slot.id)}
                        className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between transition-all ${
                          isClosed
                            ? 'bg-zinc-100 border-zinc-200 text-zinc-400 cursor-not-allowed'
                            : isSelected
                            ? 'bg-[#6D5DFB]/8 border-[#6D5DFB] text-zinc-900 cursor-pointer'
                            : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300 cursor-pointer'
                        }`}
                      >
                        <div className="text-left">
                          <p
                            className={`text-[13px] font-bold tabular-nums ${
                              isClosed ? 'line-through' : ''
                            }`}
                          >
                            {formatSlotDate(slot.slot_at)}
                          </p>
                          <p className="text-[11px] text-zinc-500 tabular-nums">
                            정원 {slot.capacity}명 중 {slot.booked_count}명 신청
                          </p>
                        </div>
                        <span
                          className={`text-xs font-bold tabular-nums ${
                            isClosed
                              ? 'text-rose-500'
                              : remaining === 1
                              ? 'text-amber-600'
                              : 'text-[#0E9F72]'
                          }`}
                        >
                          {isClosed ? '마감' : `잔여 ${remaining}석`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {(talent.available_times ?? ['시간 협의']).map((time) => {
                    const active = selectedAvailableTime === time;
                    return (
                      <button
                        key={time}
                        type="button"
                        onClick={() => setSelectedAvailableTime(time)}
                        className={`h-10 px-3.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'bg-[#6D5DFB] border-[#6D5DFB] text-white'
                            : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                        }`}
                      >
                        {time}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Exchange Method & Meeting Mode */}
            <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-3">
              <h3 className="text-[14px] font-bold text-zinc-900">교환 방식</h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={talent.tp_only}
                  onClick={() => setExchangeType('direct')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-all ${
                    talent.tp_only
                      ? 'opacity-40 cursor-not-allowed bg-zinc-50 border-zinc-200'
                      : exchangeType === 'direct'
                      ? 'border-[#6D5DFB] bg-[#6D5DFB]/8 text-[#6D5DFB] cursor-pointer'
                      : 'border-zinc-200 text-zinc-700 cursor-pointer'
                  }`}
                >
                  <p className="text-xs font-bold">1:1 재능 교환</p>
                  <p className="text-[11px] text-zinc-500">0 TP 소모</p>
                </button>
                <button
                  type="button"
                  onClick={() => setExchangeType('tp')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                    exchangeType === 'tp'
                      ? 'border-[#6D5DFB] bg-[#6D5DFB]/8 text-[#6D5DFB]'
                      : 'border-zinc-200 text-zinc-700'
                  }`}
                >
                  <p className="text-xs font-bold flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5" />
                    TP로 신청
                  </p>
                  <p className="text-[11px] text-zinc-500 tabular-nums">
                    {formatTp(talent.tp_price)} TP 사용
                  </p>
                </button>
              </div>

              <div className="pt-1">
                <p className="text-xs font-semibold text-zinc-600 mb-2 flex items-center gap-1">
                  <Video className="w-3.5 h-3.5" />
                  진행 방식
                </p>
                <div className="flex gap-2">
                  {(['Zoom', '캠퍼스 대면', '구글 밋'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMeetingMethod(m)}
                      className={`flex-1 h-9 rounded-xl text-xs font-semibold border cursor-pointer ${
                        meetingMethod === m
                          ? 'bg-zinc-900 border-zinc-900 text-white'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}
      </div>

      {!loading && talent && (
        <div className="shrink-0 p-4 bg-white border-t border-zinc-200/80">
          <button
            type="button"
            disabled={submitting || talent.owner_id === CURRENT_USER_ID}
            onClick={handleRequestExchange}
            className="w-full h-12 rounded-2xl bg-[#6D5DFB] hover:bg-[#5D4CEB] disabled:bg-zinc-300 text-white font-bold text-[15px] shadow-sm transition-colors cursor-pointer"
          >
            {submitting
              ? '신청 처리 중...'
              : talent.owner_id === CURRENT_USER_ID
              ? '내가 등록한 재능입니다'
              : '이 시간으로 교환 신청하기'}
          </button>
        </div>
      )}
    </div>
  );
}
