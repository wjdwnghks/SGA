import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Plus, ShieldCheck, Sparkles } from 'lucide-react';
import { CURRENT_USER_ID, supabase } from '../lib/supabase';
import { Profile, ProfileSkill } from '../types/database';
import { ProfileSkeleton } from '../components/Skeletons';

interface OnboardingScreenProps {
  onBack: () => void;
  onComplete: () => void;
  showToast: (type: 'success' | 'error' | 'info', message: string) => void;
  onProfileUpdated: (profile: Profile) => void;
}

const HAVE_PRESETS = [
  '파이썬기초',
  '노션템플릿',
  'PPT디자인',
  '영상편집',
  '영어회화',
  '엑셀자동화',
  '자소서첨삭',
  '포토샵·일러스트',
  '데이터분석',
];

const WANT_PRESETS = [
  '영상편집',
  '영어회화',
  'PPT디자인',
  '자소서첨삭',
  '파이썬기초',
  '일본어회화',
  '스피치코칭',
  '사진보정',
  '노션템플릿',
];

export function OnboardingScreen({
  onBack,
  onComplete,
  showToast,
  onProfileUpdated,
}: OnboardingScreenProps) {
  const [loading, setLoading] = useState(true);
  const [savingVerify, setSavingVerify] = useState(false);
  const [mutatingSkill, setMutatingSkill] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [skills, setSkills] = useState<ProfileSkill[]>([]);
  const [customHave, setCustomHave] = useState('');
  const [customWant, setCustomWant] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const [profileRes, skillsRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('*')
          .eq('id', CURRENT_USER_ID)
          .single(),
        supabase
          .from('profile_skills')
          .select('*')
          .eq('profile_id', CURRENT_USER_ID)
          .order('created_at', { ascending: true }),
      ]);

      if (!active) return;

      if (profileRes.error) {
        showToast('error', `프로필을 불러오지 못했어요: ${profileRes.error.message}`);
      } else if (profileRes.data) {
        setProfile(profileRes.data as Profile);
      }

      if (skillsRes.error) {
        showToast('error', `재능 목록을 불러오지 못했어요: ${skillsRes.error.message}`);
      } else {
        setSkills((skillsRes.data as ProfileSkill[]) ?? []);
      }
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [showToast]);

  const haveSkills = skills.filter((s) => s.skill_type === 'have');
  const wantSkills = skills.filter((s) => s.skill_type === 'want');

  const haveOptions = Array.from(
    new Set([...HAVE_PRESETS, ...haveSkills.map((s) => s.skill_name)])
  );
  const wantOptions = Array.from(
    new Set([...WANT_PRESETS, ...wantSkills.map((s) => s.skill_name)])
  );

  async function handleToggleSkill(type: 'have' | 'want', skillName: string) {
    const trimmed = skillName.trim();
    if (!trimmed) return;
    const key = `${type}:${trimmed}`;
    if (mutatingSkill === key) return;

    const existing = skills.find(
      (s) => s.skill_type === type && s.skill_name === trimmed
    );

    setMutatingSkill(key);
    try {
      if (existing) {
        const { error } = await supabase
          .from('profile_skills')
          .delete()
          .eq('id', existing.id);
        if (error) throw error;
        setSkills((prev) => prev.filter((s) => s.id !== existing.id));
      } else {
        const currentCount = type === 'have' ? haveSkills.length : wantSkills.length;
        if (currentCount >= 3) {
          showToast(
            'info',
            type === 'have'
              ? '줄 수 있는 재능은 최대 3개까지 선택할 수 있어요.'
              : '받고 싶은 재능은 최대 3개까지 선택할 수 있어요.'
          );
          return;
        }
        const { data, error } = await supabase
          .from('profile_skills')
          .insert({
            profile_id: CURRENT_USER_ID,
            skill_type: type,
            skill_name: trimmed,
          })
          .select()
          .single();
        if (error) throw error;
        if (data) {
          setSkills((prev) => [...prev, data as ProfileSkill]);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '저장에 실패했어요.';
      showToast('error', msg);
    } finally {
      setMutatingSkill(null);
    }
  }

  async function handleSelectVerifyMethod(method: 'webmail' | 'student_id') {
    if (!profile || savingVerify) return;
    setSavingVerify(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({
          verify_method: method,
          is_verified: true,
        })
        .eq('id', CURRENT_USER_ID)
        .select()
        .single();
      if (error) throw error;
      if (data) {
        const updated = data as Profile;
        setProfile(updated);
        onProfileUpdated(updated);
        showToast(
          'success',
          method === 'webmail'
            ? '학교 웹메일 인증이 완료되었어요.'
            : '학생증 인증이 완료되었어요.'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '인증 상태 변경 실패';
      showToast('error', msg);
    } finally {
      setSavingVerify(false);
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
        <h1 className="text-[16px] font-bold text-zinc-900">캠퍼스 재능 온보딩</h1>
        <span className="text-xs font-semibold text-[#6D5DFB] tabular-nums">
          {haveSkills.length + wantSkills.length}/6
        </span>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {loading ? (
          <ProfileSkeleton />
        ) : (
          <div className="p-4 space-y-5 pb-28">
            {/* Hero intro */}
            <section className="rounded-3xl bg-gradient-to-br from-[#6D5DFB] to-[#5847EB] p-5 text-white shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold text-white/85 mb-1.5">
                <Sparkles className="w-4 h-4 text-[#20C997]" />
                <span>캠퍼스 신뢰 매칭 시작</span>
              </div>
              <h2 className="text-[19px] font-bold leading-snug">
                {profile?.display_name ?? '학우'}님의 재능을 알려주세요
              </h2>
              <p className="mt-1.5 text-[13px] text-white/85 leading-relaxed">
                나눌 수 있는 재능과 배우고 싶은 재능을 각각 최대 3개까지 고르면 딱 맞는 학우를 추천해 드려요.
              </p>
            </section>

            {/* School Verification Card */}
            <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck
                      className={`w-4 h-4 ${
                        profile?.is_verified ? 'text-[#20C997]' : 'text-zinc-400'
                      }`}
                    />
                    <h3 className="text-[14px] font-bold text-zinc-900">
                      캠퍼스 재학 인증
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    {profile?.school_name} · {profile?.department} {profile?.student_year}학번 ({profile?.enrollment_status})
                  </p>
                </div>
                <span
                  className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                    profile?.is_verified
                      ? 'bg-[#20C997]/15 text-[#0E9F72]'
                      : 'bg-zinc-100 text-zinc-500'
                  }`}
                >
                  {profile?.is_verified ? '인증 완료' : '미인증'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={savingVerify}
                  onClick={() => handleSelectVerifyMethod('webmail')}
                  className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    profile?.verify_method === 'webmail'
                      ? 'border-[#6D5DFB] bg-[#6D5DFB]/8 text-[#6D5DFB]'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold">학교 웹메일</span>
                    {profile?.verify_method === 'webmail' && (
                      <Check className="w-4 h-4 text-[#6D5DFB]" />
                    )}
                  </div>
                  <span className="block text-[11px] text-zinc-500 mt-0.5">
                    @ac.kr 즉시 인증
                  </span>
                </button>

                <button
                  type="button"
                  disabled={savingVerify}
                  onClick={() => handleSelectVerifyMethod('student_id')}
                  className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    profile?.verify_method === 'student_id'
                      ? 'border-[#6D5DFB] bg-[#6D5DFB]/8 text-[#6D5DFB]'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold">모바일 학생증</span>
                    {profile?.verify_method === 'student_id' && (
                      <Check className="w-4 h-4 text-[#6D5DFB]" />
                    )}
                  </div>
                  <span className="block text-[11px] text-zinc-500 mt-0.5">
                    재학 증명 확인
                  </span>
                </button>
              </div>
            </section>

            {/* HAVE Skills */}
            <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-[15px] font-bold text-zinc-900">
                    줄 수 있는 재능 (HAVE)
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    내가 학우에게 도와줄 수 있는 분야를 최대 3개 선택하세요.
                  </p>
                </div>
                <span className="text-xs font-bold text-[#6D5DFB] tabular-nums">
                  {haveSkills.length} / 3
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {haveOptions.map((skill) => {
                  const selected = haveSkills.some((s) => s.skill_name === skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      disabled={mutatingSkill === `have:${skill}`}
                      onClick={() => handleToggleSkill('have', skill)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-[13px] font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                        selected
                          ? 'bg-[#6D5DFB] border-[#6D5DFB] text-white shadow-xs'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-700 hover:border-zinc-300'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                      <span>{skill}</span>
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleToggleSkill('have', customHave);
                  setCustomHave('');
                }}
                className="flex gap-2 pt-1"
              >
                <input
                  type="text"
                  value={customHave}
                  onChange={(e) => setCustomHave(e.target.value)}
                  placeholder="직접 입력 (예: 피그마 프로토타입)"
                  className="flex-1 h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-[13px] focus:outline-none focus:border-[#6D5DFB]"
                />
                <button
                  type="submit"
                  className="h-10 px-3.5 rounded-xl bg-zinc-900 text-white text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  추가
                </button>
              </form>
            </section>

            {/* WANT Skills */}
            <section className="rounded-2xl bg-white p-4 border border-zinc-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-[15px] font-bold text-zinc-900">
                    받고 싶은 재능 (WANT)
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    배우거나 도움받고 싶은 분야를 최대 3개 선택하세요.
                  </p>
                </div>
                <span className="text-xs font-bold text-[#0E9F72] tabular-nums">
                  {wantSkills.length} / 3
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {wantOptions.map((skill) => {
                  const selected = wantSkills.some((s) => s.skill_name === skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      disabled={mutatingSkill === `want:${skill}`}
                      onClick={() => handleToggleSkill('want', skill)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-[13px] font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                        selected
                          ? 'bg-[#20C997] border-[#20C997] text-white shadow-xs'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-700 hover:border-zinc-300'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                      <span>{skill}</span>
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleToggleSkill('want', customWant);
                  setCustomWant('');
                }}
                className="flex gap-2 pt-1"
              >
                <input
                  type="text"
                  value={customWant}
                  onChange={(e) => setCustomWant(e.target.value)}
                  placeholder="직접 입력 (예: 토익 스피킹)"
                  className="flex-1 h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-[13px] focus:outline-none focus:border-[#20C997]"
                />
                <button
                  type="submit"
                  className="h-10 px-3.5 rounded-xl bg-zinc-900 text-white text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  추가
                </button>
              </form>
            </section>
          </div>
        )}
      </div>

      <div className="shrink-0 p-4 bg-white border-t border-zinc-200/80">
        <button
          type="button"
          onClick={onComplete}
          className="w-full h-12 rounded-2xl bg-[#6D5DFB] hover:bg-[#5D4CEB] text-white font-bold text-[15px] shadow-sm transition-colors cursor-pointer"
        >
          저장하고 홈으로 이동하기
        </button>
      </div>
    </div>
  );
}
