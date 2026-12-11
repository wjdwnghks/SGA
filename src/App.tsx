import { useCallback, useEffect, useState } from 'react';
import { CURRENT_USER_ID, supabase } from './lib/supabase';
import { Profile, ScreenRoute, TabKey } from './types/database';
import { BottomTabBar } from './components/BottomTabBar';
import { ToastContainer, ToastItem } from './components/Toast';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { HomeMarketplaceScreen } from './screens/HomeMarketplaceScreen';
import { MatchingScreen } from './screens/MatchingScreen';
import { DetailsScreen } from './screens/DetailsScreen';
import { EnrollScreen } from './screens/EnrollScreen';
import { ChatScreen } from './screens/ChatScreen';
import { MyJuScreen } from './screens/MyJuScreen';

export default function App() {
  const [route, setRoute] = useState<ScreenRoute>({ name: 'tab', tab: 'home' });
  const [previousTab, setPreviousTab] = useState<TabKey>('home');
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [activeExchangeId, setActiveExchangeId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback(
    (type: 'success' | 'error' | 'info', message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshCurrentUser = useCallback(async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', CURRENT_USER_ID)
      .single();
    if (error) {
      showToast('error', `사용자 정보를 불러오지 못했어요: ${error.message}`);
      return;
    }
    if (data) {
      setCurrentUser(data as Profile);
    }
  }, [showToast]);

  useEffect(() => {
    refreshCurrentUser();

    const channel = supabase
      .channel(`profile-${CURRENT_USER_ID}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${CURRENT_USER_ID}`,
        },
        (payload) => {
          setCurrentUser(payload.new as Profile);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refreshCurrentUser]);

  const activeTab: TabKey =
    route.name === 'tab' ? route.tab : previousTab;

  function handleSelectTab(tab: TabKey) {
    setPreviousTab(tab);
    setRoute({ name: 'tab', tab });
  }

  function handleOpenDetails(talentId: string) {
    if (route.name === 'tab') {
      setPreviousTab(route.tab);
    }
    setRoute({ name: 'details', talentId });
  }

  function handleOpenOnboarding() {
    if (route.name === 'tab') {
      setPreviousTab(route.tab);
    }
    setRoute({ name: 'onboarding' });
  }

  function handleRequestCreated(exchangeId: string) {
    setActiveExchangeId(exchangeId);
    setPreviousTab('chat');
    setRoute({ name: 'tab', tab: 'chat' });
  }

  function handleOpenChatFromMy(exchangeId: string) {
    setActiveExchangeId(exchangeId);
    setPreviousTab('chat');
    setRoute({ name: 'tab', tab: 'chat' });
  }

  return (
    <div className="min-h-screen w-full bg-[#EAEAF2] flex items-center justify-center md:py-6">
      {/* 390x844 Mobile Frame */}
      <div className="relative w-[390px] h-[844px] max-w-full bg-[#F7F7FB] md:rounded-[38px] md:shadow-[0_24px_60px_rgba(24,24,27,0.16)] md:border-[6px] md:border-zinc-900 overflow-hidden flex flex-col">
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />

        <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {route.name === 'onboarding' && (
            <OnboardingScreen
              onBack={() => setRoute({ name: 'tab', tab: previousTab })}
              onComplete={() => setRoute({ name: 'tab', tab: 'home' })}
              onProfileUpdated={(updated) => setCurrentUser(updated)}
              showToast={showToast}
            />
          )}

          {route.name === 'details' && (
            <DetailsScreen
              talentId={route.talentId}
              onBack={() => setRoute({ name: 'tab', tab: previousTab })}
              onRequestCreated={handleRequestCreated}
              showToast={showToast}
            />
          )}

          {route.name === 'tab' && route.tab === 'home' && (
            <HomeMarketplaceScreen
              currentUser={currentUser}
              onSelectTalent={handleOpenDetails}
              onOpenOnboarding={handleOpenOnboarding}
              onOpenMatchingTab={() => handleSelectTab('matching')}
              showToast={showToast}
            />
          )}

          {route.name === 'tab' && route.tab === 'matching' && (
            <MatchingScreen
              onOpenOnboarding={handleOpenOnboarding}
              onSelectTalent={handleOpenDetails}
              showToast={showToast}
            />
          )}

          {route.name === 'tab' && route.tab === 'enroll' && (
            <EnrollScreen
              onEnrolled={() => handleSelectTab('home')}
              showToast={showToast}
            />
          )}

          {route.name === 'tab' && route.tab === 'chat' && (
            <ChatScreen
              activeExchangeId={activeExchangeId}
              onSelectExchange={(id) => setActiveExchangeId(id)}
              onSettled={refreshCurrentUser}
              showToast={showToast}
            />
          )}

          {route.name === 'tab' && route.tab === 'my' && (
            <MyJuScreen
              onOpenOnboarding={handleOpenOnboarding}
              onOpenChat={handleOpenChatFromMy}
              showToast={showToast}
            />
          )}
        </main>

        {route.name === 'tab' && (
          <BottomTabBar
            activeTab={activeTab}
            onSelectTab={handleSelectTab}
          />
        )}
      </div>
    </div>
  );
}
