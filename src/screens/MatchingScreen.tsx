import { useEffect, useState } from 'react';
import { ArrowRight, ShieldCheck, SlidersHorizontal, Sparkles } from 'lucide-react';
import { CURRENT_USER_ID, supabase } from '../lib/supabase';
import { MatchRecommendation, ProfileSkill, Talent } from '../types/database';
import { Avatar } from '../components/Avatar';
import { HomeSkeleton } from '../components/Skeletons';
import { formatTp } from '../utils/formatters';

interface MatchingScreenProps {
  onOpenOnboarding: () => void;
  onSelectTalent: (talentId: string) => void;
  showToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function MatchingScreen({
  onOpenOnboarding,
  onSelectTalent,
  showToast,
}: MatchingScreenProps) {
  const [loading, setLoading] = useState(true);
  const [skills, setSkills] = useState<ProfileSkill[]>([]);
  const [recommendations, setRecommendations] = useState<MatchRecommendation[]>([]);
  const [talents, setTalents] = useState<Talent[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [skillsRes, recsRes, talentsRes] = await Promise.all([
          supabase
            .from('profile_skills')
            .select('*')
            .eq('profile_id', CURRENT_USER_ID),
          supabase
            .from('match_recommendations')
            .select('*, partner:profiles!partner_id(*)')
            .eq('profile_id', CURRENT_USER_ID)
            .order('match_rate', { ascending: false }),
          supabase
            .from('talents')
            .select('*, owner:profiles!owner_id(*)')
            .neq('owner_id', CURRENT_USER_ID)
            .order('created_at', { ascending: false }),
        ]);

        if (!active) return;
        if (skillsRes.error) throw skillsRes.error;
        if (recsRes.error) throw recsRes.error;
        if (talentsRes.error) throw talentsRes.error;

        setSkills((skillsRes.data as ProfileSkill[]) ?? []);
        setRecommendations((recsRes.data as MatchRecommendation[]) ?? []);
        setTalents((talentsRes.data as Talent[]) ?? []);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : '매칭 정보를 불러오지 못했어요.';
        showToast('error', msg);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [showToast]);

  const haveSkills = skills.filter((s) => s.skill_type === 'have');
  const wantSkills = skills.filter((s) => s.skill_type === 'want');

  async function handleOpenPartnerTalent(partnerId: string) {
    const found = talents.find((t) => t.owner_id === partnerId);
    if (found) {
      onSelectTalent(found.id);
      return;
    }
    showToast('info', '해당 학우의 열린 재능 게시물이 아직 없어요.');
  }

  return (
    <div className="flex flex-col h-full bg-[#F7F7FB]">
      <header className="shrink-0 h-14 px-4 bg-white border-b border-zinc-200/70 flex items-center justify-between">
        <h1 className="text-[17px] font-bold text-zinc-900">맞춤 매칭</h1>
        <button
          type="button"
          onClick={onOpenOnboarding}
          className="h-9 px-3 rounded-xl bg-[#6D5DFB]/10 text-[#6D5DFB] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>스킬 · 인증 설정</span>
        </button>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {loading ? (
          <HomeSkeleton />
        ) : (
          <div className="p-4 space-y-5 pb-6">
            {/* My Skills Summary */}
            <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-bold text-zinc-900">
                  내 매칭 기준 스킬
                </h2>
                <button
                  type="button"
                  onClick={onOpenOnboarding}
                  className="text-xs font-semibold text-[#6D5DFB] cursor-pointer"
                >
                  수정하기
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-start gap-2">
                  <span className="shrink-0 w-16 font-semibold text-zinc-500">
                    줄 수 있음
                  </span>
                  <span className="font-semibold text-zinc-900">
                    {haveSkills.length > 0
                      ? haveSkills.map((s) => s.skill_name).join(' · ')
                      : '설정된 스킬 없음'}
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="shrink-0 w-16 font-semibold text-zinc-500">
                    받고 싶음
                  </span>
                  <span className="font-semibold text-[#6D5DFB]">
                    {wantSkills.length > 0
                      ? wantSkills.map((s) => s.skill_name).join(' · ')
                      : '설정된 스킬 없음'}
                  </span>
                </div>
              </div>
            </section>

            {/* Match Recommendations */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#6D5DFB]" />
                <h2 className="text-[15px] font-bold text-zinc-900">
                  추천 교환 상대 ({recommendations.length})
                </h2>
              </div>

              {recommendations.length === 0 ? (
                <div className="rounded-2xl bg-white p-5 border border-zinc-200/80 text-center space-y-2">
                  <p className="text-xs text-zinc-500">
                    아직 생성된 맞춤 매칭 추천이 없어요.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenOnboarding}
                    className="h-9 px-4 rounded-xl bg-[#6D5DFB] text-white text-xs font-bold cursor-pointer"
                  >
                    온보딩 스킬 설정하기
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {recommendations.map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => handleOpenPartnerTalent(rec.partner_id)}
                      className="w-full text-left rounded-2xl bg-white p-4 border border-zinc-200/80 hover:border-[#6D5DFB]/60 transition-all cursor-pointer space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            name={rec.partner?.display_name ?? '학우'}
                            avatarUrl={rec.partner?.avatar_url}
                            size="md"
                            verified={rec.partner?.is_verified}
                          />
                          <div>
                            <div className="flex items-center gap-1">
                              <span className="text-sm font-bold text-zinc-900">
                                {rec.partner?.display_name}
                              </span>
                              {rec.partner?.is_verified && (
                                <ShieldCheck className="w-3.5 h-3.5 text-[#20C997]" />
                              )}
                            </div>
                            <p className="text-xs text-zinc-500">
                              {rec.partner?.department} {rec.partner?.student_year}학번
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-extrabold text-[#6D5DFB] tabular-nums">
                            {rec.match_rate}% 일치
                          </span>
                          {rec.badge_label && (
                            <span className="block text-[11px] font-semibold text-[#0E9F72]">
                              {rec.badge_label}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#F7F7FB] px-3 py-2 flex items-center justify-between text-xs">
                        <span className="font-bold text-zinc-900">
                          {rec.offer_skill}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
                        <span className="font-bold text-[#6D5DFB]">
                          {rec.want_skill} ({rec.want_hours}시간)
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Open Talents Ready to Exchange */}
            <section className="space-y-2.5">
              <h2 className="text-[15px] font-bold text-zinc-900">
                지금 바로 신청 가능한 재능
              </h2>
              <div className="space-y-2.5">
                {talents.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTalent(t.id)}
                    className="w-full text-left rounded-2xl bg-white p-3.5 border border-zinc-200/80 hover:border-[#6D5DFB]/60 transition-all cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#6D5DFB]">
                        {t.category} · {t.owner?.display_name ?? '학우'}
                      </p>
                      <p className="text-[14px] font-bold text-zinc-900 truncate mt-0.5">
                        {t.title}
                      </p>
                      <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                        희망: {t.tp_only ? 'TP 전용' : t.wanted_talent || '협의'}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-extrabold text-[#6D5DFB] tabular-nums">
                      {formatTp(t.tp_price)} TP
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
