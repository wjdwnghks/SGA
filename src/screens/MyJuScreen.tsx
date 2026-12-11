import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  ChevronRight,
  Coins,
  FolderOpen,
  MessageSquareHeart,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { CURRENT_USER_ID, supabase } from '../lib/supabase';
import {
  ExchangeRequest,
  PortfolioItem,
  Profile,
  ProfileSkill,
  Review,
} from '../types/database';
import { Avatar } from '../components/Avatar';
import { ProfileSkeleton } from '../components/Skeletons';
import {
  formatKrw,
  formatRelativeTime,
  formatSlotDate,
  formatTp,
  getExchangeStatusLabel,
} from '../utils/formatters';

interface MyJuScreenProps {
  onOpenOnboarding: () => void;
  onOpenChat: (exchangeId: string) => void;
  showToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function MyJuScreen({
  onOpenOnboarding,
  onOpenChat,
  showToast,
}: MyJuScreenProps) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [topPercent, setTopPercent] = useState<number>(1);
  const [skills, setSkills] = useState<ProfileSkill[]>([]);
  const [portfolios, setPortfolios] = useState<PortfolioItem[]>([]);
  const [exchanges, setExchanges] = useState<ExchangeRequest[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);

  const loadMyData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        profileRes,
        allScoresRes,
        skillsRes,
        portfolioRes,
        exchangesRes,
        reviewsRes,
      ] = await Promise.all([
        supabase
          .from('profiles')
          .select('*')
          .eq('id', CURRENT_USER_ID)
          .single(),
        supabase
          .from('profiles')
          .select('id, trust_score')
          .order('trust_score', { ascending: false }),
        supabase
          .from('profile_skills')
          .select('*')
          .eq('profile_id', CURRENT_USER_ID),
        supabase
          .from('portfolio_items')
          .select('*')
          .eq('profile_id', CURRENT_USER_ID)
          .order('created_at', { ascending: false }),
        supabase
          .from('exchange_requests')
          .select(
            '*, talent:talents(*), requester:profiles!requester_id(*), owner:profiles!owner_id(*)'
          )
          .or(`requester_id.eq.${CURRENT_USER_ID},owner_id.eq.${CURRENT_USER_ID}`)
          .order('created_at', { ascending: false }),
        supabase
          .from('reviews')
          .select('*, reviewer:profiles!reviewer_id(*)')
          .eq('reviewee_id', CURRENT_USER_ID)
          .order('created_at', { ascending: false }),
      ]);

      if (profileRes.error) throw profileRes.error;
      if (allScoresRes.error) throw allScoresRes.error;
      if (skillsRes.error) throw skillsRes.error;
      if (portfolioRes.error) throw portfolioRes.error;
      if (exchangesRes.error) throw exchangesRes.error;
      if (reviewsRes.error) throw reviewsRes.error;

      const myProfile = profileRes.data as Profile;
      setProfile(myProfile);

      const allProfiles = (allScoresRes.data as { id: string; trust_score: number }[]) ?? [];
      if (allProfiles.length > 0) {
        const higherCount = allProfiles.filter(
          (p) => Number(p.trust_score) > Number(myProfile.trust_score)
        ).length;
        const rank = higherCount + 1;
        const pct = Math.max(1, Math.round((rank / allProfiles.length) * 100));
        setTopPercent(pct);
      }

      setSkills((skillsRes.data as ProfileSkill[]) ?? []);
      setPortfolios((portfolioRes.data as PortfolioItem[]) ?? []);
      setExchanges((exchangesRes.data as ExchangeRequest[]) ?? []);
      setReviews((reviewsRes.data as Review[]) ?? []);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : '내 정보를 불러오지 못했어요.';
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadMyData();
  }, [loadMyData]);

  const haveSkills = skills.filter((s) => s.skill_type === 'have');
  const wantSkills = skills.filter((s) => s.skill_type === 'want');

  return (
    <div className="flex flex-col h-full bg-[#F7F7FB]">
      <header className="shrink-0 h-14 px-4 bg-white border-b border-zinc-200/70 flex items-center justify-between">
        <h1 className="text-[17px] font-bold text-zinc-900">내 정보</h1>
        <button
          type="button"
          onClick={onOpenOnboarding}
          className="h-9 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200/70 text-zinc-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#6D5DFB]" />
          <span>스킬 · 인증 관리</span>
        </button>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {loading ? (
          <ProfileSkeleton />
        ) : !profile ? (
          <div className="p-6 text-center text-sm text-zinc-500">
            프로필 정보를 불러오지 못했어요.
          </div>
        ) : (
          <div className="p-4 space-y-4 pb-6">
            {/* Hero Profile Card */}
            <section className="rounded-3xl bg-gradient-to-br from-[#6D5DFB] to-[#5645EC] p-5 text-white shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    name={profile.display_name}
                    avatarUrl={profile.avatar_url}
                    size="lg"
                    verified={profile.is_verified}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-[18px] font-bold truncate">
                        {profile.display_name}
                      </h2>
                      {profile.is_verified && (
                        <ShieldCheck className="w-4 h-4 text-[#20C997] shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-white/85 truncate mt-0.5">
                      {profile.school_name} · {profile.department}{' '}
                      {profile.student_year}학번 ({profile.enrollment_status})
                    </p>
                    <p className="text-[11px] text-white/75 mt-0.5">
                      {profile.verify_method === 'webmail'
                        ? '학교 웹메일 인증 완료'
                        : profile.verify_method === 'student_id'
                        ? '모바일 학생증 인증 완료'
                        : '인증 대기'}
                    </p>
                  </div>
                </div>

                <span className="shrink-0 px-2.5 py-1 rounded-xl bg-white/15 text-[#20C997] text-[11px] font-extrabold flex items-center gap-1 tabular-nums">
                  <Award className="w-3.5 h-3.5" />
                  캠퍼스 상위 {topPercent}%
                </span>
              </div>

              <div className="rounded-2xl bg-white/12 px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] text-white/75">보유 타임포인트</p>
                  <p className="text-[20px] font-extrabold tabular-nums flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-[#20C997]" />
                    {formatTp(profile.tp_balance)} TP
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-white/75">누적 교환 가치</p>
                  <p className="text-[15px] font-bold tabular-nums">
                    {formatKrw(profile.total_exchanged_value_krw)}
                  </p>
                </div>
              </div>
            </section>

            {/* Trust Metrics */}
            <section className="grid grid-cols-4 gap-2">
              <div className="rounded-2xl bg-white p-3 border border-zinc-200/80 text-center">
                <p className="text-[11px] text-zinc-500">신뢰점수</p>
                <p className="text-[15px] font-extrabold text-[#6D5DFB] tabular-nums mt-0.5">
                  {profile.trust_score}
                </p>
              </div>
              <div className="rounded-2xl bg-white p-3 border border-zinc-200/80 text-center">
                <p className="text-[11px] text-zinc-500">약속이행</p>
                <p className="text-[15px] font-extrabold text-zinc-900 tabular-nums mt-0.5">
                  {profile.promise_rate}%
                </p>
              </div>
              <div className="rounded-2xl bg-white p-3 border border-zinc-200/80 text-center">
                <p className="text-[11px] text-zinc-500">교환완료</p>
                <p className="text-[15px] font-extrabold text-zinc-900 tabular-nums mt-0.5">
                  {profile.completed_count}건
                </p>
              </div>
              <div className="rounded-2xl bg-white p-3 border border-zinc-200/80 text-center">
                <p className="text-[11px] text-zinc-500">평균응답</p>
                <p className="text-[15px] font-extrabold text-[#0E9F72] tabular-nums mt-0.5">
                  {profile.avg_response_minutes}분
                </p>
              </div>
            </section>

            {/* My Skills */}
            <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-bold text-zinc-900">
                  나의 보유 · 희망 재능
                </h3>
                <button
                  type="button"
                  onClick={onOpenOnboarding}
                  className="text-xs font-semibold text-[#6D5DFB] cursor-pointer"
                >
                  편집
                </button>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-3 py-1 border-b border-zinc-100">
                  <span className="text-zinc-500 shrink-0">줄 수 있는 재능</span>
                  <span className="font-bold text-zinc-900 text-right">
                    {haveSkills.map((s) => s.skill_name).join(' · ') || '없음'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-1">
                  <span className="text-zinc-500 shrink-0">받고 싶은 재능</span>
                  <span className="font-bold text-[#6D5DFB] text-right">
                    {wantSkills.map((s) => s.skill_name).join(' · ') || '없음'}
                  </span>
                </div>
              </div>
            </section>

            {/* Portfolio Items */}
            <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <FolderOpen className="w-4 h-4 text-[#6D5DFB]" />
                  <h3 className="text-[14px] font-bold text-zinc-900">
                    내 포트폴리오 ({portfolios.length})
                  </h3>
                </div>
              </div>

              {portfolios.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  재능 등록 시 첨부한 포트폴리오가 여기에 표시됩니다.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {portfolios.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl bg-[#F7F7FB] p-3 border border-zinc-200/60"
                    >
                      <p className="text-xs font-bold text-zinc-900 truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                        {item.link_url || formatRelativeTime(item.created_at)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Exchange History */}
            <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-2.5">
              <h3 className="text-[14px] font-bold text-zinc-900">
                교환 내역 ({exchanges.length})
              </h3>
              {exchanges.length === 0 ? (
                <p className="text-xs text-zinc-500">아직 교환 내역이 없어요.</p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {exchanges.map((ex) => {
                    const other =
                      ex.requester_id === CURRENT_USER_ID ? ex.owner : ex.requester;
                    const st = getExchangeStatusLabel(ex.status);
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => onOpenChat(ex.id)}
                        className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-zinc-50 rounded-xl px-1 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-zinc-900 truncate">
                            {ex.talent?.title ?? '재능 교환'}
                          </p>
                          <p className="text-[11px] text-zinc-500 truncate">
                            {other?.display_name ?? '학우'} ·{' '}
                            {formatSlotDate(ex.scheduled_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${st.bgClass} ${st.textClass}`}
                          >
                            {st.label}
                          </span>
                          <ChevronRight className="w-4 h-4 text-zinc-400" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Received Reviews */}
            <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <MessageSquareHeart className="w-4 h-4 text-[#20C997]" />
                  <h3 className="text-[14px] font-bold text-zinc-900">
                    받은 후기 ({reviews.length})
                  </h3>
                </div>
              </div>

              {reviews.length === 0 ? (
                <p className="text-xs text-zinc-500">아직 받은 후기가 없어요.</p>
              ) : (
                <div className="space-y-3">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-2xl bg-[#F7F7FB] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Avatar
                            name={rev.reviewer?.display_name ?? '학우'}
                            avatarUrl={rev.reviewer?.avatar_url}
                            size="sm"
                            verified={rev.reviewer?.is_verified}
                          />
                          <div>
                            <p className="text-xs font-bold text-zinc-900">
                              {rev.reviewer?.display_name ?? '학우'}
                            </p>
                            <p className="text-[10px] text-zinc-500">
                              {rev.reviewer?.department} {rev.reviewer?.student_year}학번
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] text-zinc-400">
                          {formatRelativeTime(rev.created_at)}
                        </span>
                      </div>

                      <p className="text-xs text-zinc-800 leading-relaxed break-keep">
                        {rev.comment}
                      </p>

                      {rev.tags && rev.tags.length > 0 && (
                        <p className="text-[11px] font-semibold text-[#6D5DFB]">
                          {rev.tags.join(' · ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
