import { Home, MessageCircle, PlusCircle, Sparkles, User } from 'lucide-react';
import { TabKey } from '../types/database';

interface BottomTabBarProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  unreadChatCount?: number;
}

const TABS: { key: TabKey; label: string; icon: typeof Home }[] = [
  { key: 'home', label: '홈', icon: Home },
  { key: 'matching', label: '매칭', icon: Sparkles },
  { key: 'enroll', label: '재능 등록', icon: PlusCircle },
  { key: 'chat', label: '채팅', icon: MessageCircle },
  { key: 'my', label: '내 정보', icon: User },
];

export function BottomTabBar({
  activeTab,
  onSelectTab,
  unreadChatCount = 0,
}: BottomTabBarProps) {
  return (
    <nav
      aria-label="하단 메인 메뉴"
      className="shrink-0 h-[66px] bg-white/95 backdrop-blur-md border-t border-zinc-200/80 grid grid-cols-5 items-center px-1 z-30"
    >
      {TABS.map(({ key, label, icon: Icon }) => {
        const isActive = activeTab === key;
        const isEnroll = key === 'enroll';
        return (
          <button
            key={key}
            type="button"
            onClick={() => onSelectTab(key)}
            className={`relative flex flex-col items-center justify-center min-h-[48px] gap-1 rounded-xl transition-colors cursor-pointer ${
              isActive ? 'text-[#6D5DFB]' : 'text-zinc-400 hover:text-zinc-600'
            }`}
          >
            <div className="relative flex items-center justify-center">
              <Icon
                className={`w-[22px] h-[22px] transition-transform ${
                  isEnroll && isActive ? 'scale-105' : ''
                }`}
                strokeWidth={isActive ? 2.3 : 1.8}
              />
              {key === 'chat' && unreadChatCount > 0 && (
                <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#20C997] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadChatCount}
                </span>
              )}
            </div>
            <span
              className={`text-[11px] leading-none whitespace-nowrap ${
                isActive ? 'font-bold text-[#6D5DFB]' : 'font-medium text-zinc-500'
              }`}
            >
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
