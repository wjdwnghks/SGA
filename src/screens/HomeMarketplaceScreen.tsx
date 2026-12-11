import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Coins,
  Flame,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { CURRENT_USER_ID, supabase } from '../lib/supabase';
import {
  CampusStats,
  MatchRecommendation,
  Profile,
  Talent,
} from '../types/database';
import { Avatar } from '../components/Avatar';
import { HomeSkeleton } from '../components/Skeletons';
import { formatRelativeTime, formatTp } from '../utils/formatters';

interface HomeMarketplaceScreenProps {
  currentUser: Profile | null;
  onSelectTalent: (talentId: string) => void;
  onOpenOnboarding: () => void;
  onOpenMatchingTab: () => void;
  showToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function HomeMarketplaceScreen({
  currentUser,
  onSelectTalent,
  onOpenOnboarding,
  onOpenMatchingTab,
  showToast,
}: HomeMarketplaceScreenProps) {
  const [loading, setLoading] = useState(true);
  const [talents, setTalents] = useState<Talent[]>([]);
  const [campusStats, setCampusStats] = useState<CampusStats | null>(null);
  const [recommendations, setRecommendations] = useState<MatchRecommendation[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('전체');
  const [openingPartnerId, setOpeningPartnerId] = useState<string | null>(null);

  const fetchFeed = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const [talentsRes, statsRes, recsRes] = await Promise.all([
          supabase
            .from('talents')
            .select('*, owner:profiles!owner_id(*)')
            .order('created_at', { ascending: false }),
          supabase.from('campus_stats').select('*').limit(1).maybeSingle(),
          supabase
            .from('match_recommendations')
            .select('*, partner:profiles!partner_id(*)')
            .eq('profile_id', CURRENT_USER_ID)
            .order('match_rate', { ascending: false }),
        ]);

        if (talentsRes.error) throw talentsRes.error;
        if (statsRes.error) throw statsRes.error;
        if (recsRes.error) throw recsRes.error;

        setTalents((talentsRes.data as Talent[]) ?? []);
        setCampusStats((statsRes.data as CampusStats | null) ?? null);
        setRecommendations((recsRes.data as MatchRecommendation[]) ?? []);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : '피드를 불러오지 못했어요.';
        showToast('error', msg);
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    fetchFeed();

    const channel = supabase
      .channel('home-talents-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'talents' },
        () => {
          fetchFeed(true);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'campus_stats' },
        () => {
          fetchFeed(true);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchFeed]);

  const categories = useMemo(() => {
    const dbCats = talents.map((t) => t.category).filter(Boolean);
    return ['전체', ...Array.from(new Set(dbCats))];
  }, [talents]);

  const filteredTalents = useMemo(() => {
    if (selectedCategory === '전체') return talents;
    return talents.filter((t) => t.category === selectedCategory);
  }, [talents, selectedCategory]);

  async function handleSelectRecommendation(rec: MatchRecommendation) {
    const existing = talents.find((t) => t.owner_id === rec.partner_id);
    if (existing) {
      onSelectTalent(existing.id);
      return;
    }
    setOpeningPartnerId(rec.partner_id);
    try {
      const { data, error } = await supabase
        .from('talents')
        .select('id')
        .eq('owner_id', rec.partner_id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (data?.id) {
        onSelectTalent(data.id);
      } else {
        showToast('info', '해당 학우의 열린 재능 게시물이 아직 없어요.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '상대 재능 조회 실패';
      showToast('error', msg);
    } finally {
      setOpeningPartnerId(null);
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#F7F7FB]">
      {/* Top App Bar */}
      <header className="shrink-0 h-14 px-4 bg-white border-b border-zinc-200/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[19px] font-extrabold tracking-tight text-[#6D5DFB] whitespace-nowrap">
            주스
          </span>
          <span className="text-xs font-medium text-zinc-500 truncate">
            {currentUser?.school_name ?? '캠퍼스'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="h-8 px-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200/80 text-zinc-700 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#6D5DFB]" />
            <span>내 스킬</span>
          </button>

          <div
            title="보유 타임포인트"
            className="h-8 px-2.5 rounded-xl bg-[#6D5DFB]/10 text-[#6D5DFB] text-xs font-bold flex items-center gap-1 tabular-nums"
          >
            <Coins className="w-3.5 h-3.5" />
            <span>{formatTp(currentUser?.tp_balance)} TP</span>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {loading ? (
          <HomeSkeleton />
        ) : (
          <div className="p-4 space-y-5 pb-6">
            {/* Campus Live Stats Banner */}
            <section className="rounded-2xl bg-gradient-to-r from-[#6D5DFB] to-[#5646EC] px-4 py-3.5 text-white shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <Flame className="w-4 h-4 text-[#20C997]" />
                  </div>
                  <p className="text-[13px] font-semibold leading-snug break-keep">
                    이번 주 우리 학교에서{' '}
                    <span className="font-extrabold text-[#20C997] tabular-nums">
                      {campusStats?.weekly_exchange_count ?? 0}건
                    </span>{' '}
                    교환 · 지금{' '}
                    <span className="font-extrabold tabular-nums">
                      {campusStats?.active_exchangers ?? 0}명
                    </span>{' '}
                    교환 중
                  </p>
                </div>
              </div>
            </section>

            {/* Personalized Match Recommendations */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#6D5DFB]" />
                  <h2 className="text-[15px] font-bold text-zinc-900">
                    나와 맞는 교환 상대
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onOpenMatchingTab}
                  className="text-xs font-semibold text-zinc-500 hover:text-[#6D5DFB] flex items-center gap-0.5 cursor-pointer"
                >
                  <span>전체 보기</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {recommendations.length === 0 ? (
                <div className="rounded-2xl bg-white p-4 border border-zinc-200/80 text-center text-xs text-zinc-500">
                  온보딩에서 줄 수 있는/받고 싶은 재능을 선택하면 맞춤 상대를 추천해 드려요.
                </div>
              ) : (
                <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                  {recommendations.map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      disabled={openingPartnerId === rec.partner_id}
                      onClick={() => handleSelectRecommendation(rec)}
                      className="w-[268px] shrink-0 text-left rounded-2xl bg-white p-3.5 border border-zinc-200/80 hover:border-[#6D5DFB]/60 transition-all shadow-2xs cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar
                            name={rec.partner?.display_name ?? '학우'}
                            avatarUrl={rec.partner?.avatar_url}
                            size="sm"
                            verified={rec.partner?.is_verified}
                          />
                          <div className="min-w-0">
                            <p className="text-[13px] font-bold text-zinc-900 truncate">
                              {rec.partner?.display_name ?? '학우'}
                            </p>
                            <p className="text-[11px] text-zinc-500 truncate">
                              {rec.partner?.department} {rec.partner?.student_year}학번
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="inline-block text-[12px] font-extrabold text-[#6D5DFB] tabular-nums">
                            매칭률 {rec.match_rate}%
                          </span>
                          {rec.badge_label && (
                            <span className="block text-[10px] font-semibold text-[#0E9F72]">
                              {rec.badge_label}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#F7F7FB] px-3 py-2 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-zinc-500">줄 수 있음</span>
                          <span className="font-bold text-zinc-900">
                            {rec.offer_skill}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-zinc-500">받고 싶음</span>
                          <span className="font-bold text-[#6D5DFB]">
                            {rec.want_skill} ({rec.want_hours}시간)
                          </span>
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between text-[11px] text-zinc-500">
                        <span className="tabular-nums">
                          신뢰도 {rec.partner?.trust_score ?? 0}점
                        </span>
                        <span className="font-semibold text-[#0E9F72] tabular-nums">
                          남은 자리 {rec.slots_left}석
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Category Filter Tabs */}
            <section className="space-y-3">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {categories.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-zinc-900 text-white'
                          : 'bg-white text-zinc-600 border border-zinc-200/80 hover:text-zinc-900'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* Talents Feed */}
              <div className="space-y-3">
                {filteredTalents.length === 0 ? (
                  <div className="rounded-2xl bg-white p-8 border border-zinc-200/80 text-center">
                    <p className="text-sm font-semibold text-zinc-700">
                      등록된 재능이 아직 없어요
                    </p>
                    <p className="text-xs text-zinc-500 mt-1">
                      하단 &apos;재능 등록&apos; 탭에서 첫 번째 재능을 올려보세요.
                    </p>
                  </div>
                ) : (
                  filteredTalents.map((talent) => (
                    <button
                      key={talent.id}
                      type="button"
                      onClick={() => onSelectTalent(talent.id)}
                      className="w-full text-left rounded-2xl bg-white p-4 border border-zinc-200/80 hover:border-[#6D5DFB]/60 transition-all shadow-2xs cursor-pointer space-y-3"
                    >
                      {/* Top unboxed metadata row */}
                      <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="font-semibold text-[#6D5DFB]">
                            {talent.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{talent.level}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeTime(talent.created_at)}</span>
                        </div>
                        <span className="shrink-0 font-extrabold text-[13px] text-[#6D5DFB] tabular-nums">
                          {formatTp(talent.tp_price)} TP
                        </span>
                      </div>

                      {/* Title */}
                      <h3 className="text-[15px] font-bold text-zinc-900 leading-snug break-keep">
                        {talent.title}
                      </h3>

                      {/* Exchange target row */}
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F7FB] px-3 py-2 text-xs">
                        <span className="text-zinc-500 shrink-0">원하는 교환</span>
                        <span className="font-semibold text-zinc-900 truncate">
                          {talent.tp_only
                            ? 'TP(타임포인트) 전용 교환'
                            : talent.wanted_talent || '1:1 재능 교환'}
                        </span>
                      </div>

                      {/* Owner & time footer */}
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar
                            name={talent.owner?.display_name ?? '학우'}
                            avatarUrl={talent.owner?.avatar_url}
                            size="sm"
                            verified={talent.owner?.is_verified}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="text-xs font-bold text-zinc-900 truncate">
                                {talent.owner?.display_name ?? '학우'}
                              </span>
                              {talent.owner?.is_verified && (
                                <ShieldCheck className="w-3.5 h-3.5 text-[#20C997] shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] text-zinc-500 truncate">
                              {talent.owner?.department} {talent.owner?.student_year}학번 · 신뢰{' '}
                              <span className="tabular-nums">
                                {talent.owner?.trust_score ?? 0}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 text-[11px] text-zinc-500 shrink-0 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-zinc-400" />
                          <span>{talent.estimated_hours}시간</span>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
