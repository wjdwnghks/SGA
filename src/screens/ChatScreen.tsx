import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Coins,
  Play,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { CURRENT_USER_ID, supabase } from '../lib/supabase';
import {
  ExchangeRequest,
  Message,
  ScopeChecklistItem,
} from '../types/database';
import { Avatar } from '../components/Avatar';
import { ChatSkeleton } from '../components/Skeletons';
import {
  formatSlotDate,
  formatTimeOnly,
  getExchangeStatusLabel,
} from '../utils/formatters';

interface ChatScreenProps {
  activeExchangeId: string | null;
  onSelectExchange: (exchangeId: string) => void;
  onSettled: () => void;
  showToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function ChatScreen({
  activeExchangeId,
  onSelectExchange,
  onSettled,
  showToast,
}: ChatScreenProps) {
  const [loading, setLoading] = useState(true);
  const [exchanges, setExchanges] = useState<ExchangeRequest[]>([]);
  const [checklist, setChecklist] = useState<ScopeChecklistItem[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [settling, setSettling] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadExchanges = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('exchange_requests')
        .select(
          '*, talent:talents(*), requester:profiles!requester_id(*), owner:profiles!owner_id(*)'
        )
        .or(`requester_id.eq.${CURRENT_USER_ID},owner_id.eq.${CURRENT_USER_ID}`)
        .order('created_at', { ascending: false });

      if (error) throw error;
      const list = (data as ExchangeRequest[]) ?? [];
      setExchanges(list);
      if (list.length > 0 && !activeExchangeId) {
        onSelectExchange(list[0].id);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : '교환 목록을 불러오지 못했어요.';
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  }, [activeExchangeId, onSelectExchange, showToast]);

  useEffect(() => {
    loadExchanges();
  }, [loadExchanges]);

  const currentExchange =
    exchanges.find((e) => e.id === activeExchangeId) ?? exchanges[0] ?? null;

  const loadRoomData = useCallback(
    async (exchangeId: string) => {
      try {
        const [checklistRes, messagesRes] = await Promise.all([
          supabase
            .from('scope_checklist_items')
            .select('*')
            .eq('exchange_id', exchangeId)
            .order('sort_order', { ascending: true }),
          supabase
            .from('messages')
            .select('*')
            .eq('exchange_id', exchangeId)
            .order('created_at', { ascending: true }),
        ]);

        if (checklistRes.error) throw checklistRes.error;
        if (messagesRes.error) throw messagesRes.error;

        setChecklist((checklistRes.data as ScopeChecklistItem[]) ?? []);
        setMessages((messagesRes.data as Message[]) ?? []);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : '채팅 내역을 불러오지 못했어요.';
        showToast('error', msg);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!currentExchange) return;
    const exchangeId = currentExchange.id;
    loadRoomData(exchangeId);

    const channel = supabase
      .channel(`chat-room-${exchangeId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `exchange_id=eq.${exchangeId}`,
        },
        (payload) => {
          const incoming = payload.new as Message;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'scope_checklist_items',
          filter: `exchange_id=eq.${exchangeId}`,
        },
        (payload) => {
          const updated = payload.new as ScopeChecklistItem;
          setChecklist((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item))
          );
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'exchange_requests',
          filter: `id=eq.${exchangeId}`,
        },
        (payload) => {
          const updated = payload.new as ExchangeRequest;
          setExchanges((prev) =>
            prev.map((ex) =>
              ex.id === updated.id ? { ...ex, ...updated } : ex
            )
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentExchange?.id, loadRoomData]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleToggleChecklist(item: ScopeChecklistItem) {
    const nextValue = !item.is_checked;
    setChecklist((prev) =>
      prev.map((row) =>
        row.id === item.id ? { ...row, is_checked: nextValue } : row
      )
    );
    const { error } = await supabase
      .from('scope_checklist_items')
      .update({ is_checked: nextValue })
      .eq('id', item.id);

    if (error) {
      setChecklist((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, is_checked: item.is_checked } : row
        )
      );
      showToast('error', `체크리스트 업데이트 실패: ${error.message}`);
    }
  }

  async function handleStartExchange() {
    if (!currentExchange || updatingStatus) return;
    setUpdatingStatus(true);
    try {
      const { data, error } = await supabase
        .from('exchange_requests')
        .update({ status: 'in_progress' })
        .eq('id', currentExchange.id)
        .select()
        .single();
      if (error) throw error;
      if (data) {
        setExchanges((prev) =>
          prev.map((ex) =>
            ex.id === currentExchange.id ? { ...ex, ...(data as ExchangeRequest) } : ex
          )
        );
      }
      showToast('success', '교환이 시작되었어요! 약속 범위대로 진행해 주세요.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : '상태 변경에 실패했어요.';
      showToast('error', msg);
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleSettleExchange() {
    if (!currentExchange || settling) return;
    setSettling(true);
    try {
      const isRequester = currentExchange.requester_id === CURRENT_USER_ID;
      const doneField = isRequester
        ? { requester_done: true }
        : { owner_done: true };

      const { error: doneError } = await supabase
        .from('exchange_requests')
        .update(doneField)
        .eq('id', currentExchange.id);

      if (doneError) throw doneError;

      const { error: rpcError } = await supabase.rpc('settle_exchange', {
        p_exchange_id: currentExchange.id,
      });

      if (rpcError) throw rpcError;

      await loadExchanges();
      onSettled();
      showToast('success', '교환 완료 확인 및 정산이 처리되었어요!');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : '정산 처리 중 오류가 발생했어요.';
      showToast('error', msg);
      await loadExchanges();
    } finally {
      setSettling(false);
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!currentExchange || sending) return;
    const text = draft.trim();
    if (!text) return;

    setSending(true);
    setDraft('');
    try {
      const { data, error } = await supabase
        .from('messages')
        .insert({
          exchange_id: currentExchange.id,
          sender_id: CURRENT_USER_ID,
          body: text,
        })
        .select()
        .single();
      if (error) throw error;
      if (data) {
        const created = data as Message;
        setMessages((prev) =>
          prev.some((m) => m.id === created.id) ? prev : [...prev, created]
        );
      }
    } catch (err) {
      setDraft(text);
      const msg = err instanceof Error ? err.message : '메시지 전송 실패';
      showToast('error', msg);
    } finally {
      setSending(false);
    }
  }

  const partner = currentExchange
    ? currentExchange.requester_id === CURRENT_USER_ID
      ? currentExchange.owner
      : currentExchange.requester
    : null;

  const isMyDone = currentExchange
    ? currentExchange.requester_id === CURRENT_USER_ID
      ? currentExchange.requester_done
      : currentExchange.owner_done
    : false;

  const isSettled =
    currentExchange?.status === 'completed' ||
    currentExchange?.status === 'settled';

  const statusMeta = currentExchange
    ? getExchangeStatusLabel(currentExchange.status)
    : null;

  return (
    <div className="flex flex-col h-full bg-[#F7F7FB]">
      <header className="shrink-0 h-14 px-4 bg-white border-b border-zinc-200/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {partner && (
            <Avatar
              name={partner.display_name}
              avatarUrl={partner.avatar_url}
              size="sm"
              verified={partner.is_verified}
            />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <h1 className="text-[15px] font-bold text-zinc-900 truncate">
                {partner ? `${partner.display_name}님과의 교환` : '교환 채팅'}
              </h1>
              {partner?.is_verified && (
                <ShieldCheck className="w-3.5 h-3.5 text-[#20C997] shrink-0" />
              )}
            </div>
            {currentExchange && (
              <p className="text-[11px] text-zinc-500 truncate">
                {currentExchange.meeting_method} ·{' '}
                {formatSlotDate(currentExchange.scheduled_at)}
              </p>
            )}
          </div>
        </div>

        {statusMeta && (
          <span
            className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold ${statusMeta.bgClass} ${statusMeta.textClass}`}
          >
            {statusMeta.label}
          </span>
        )}
      </header>

      {/* Room Switcher if multiple exchanges */}
      {exchanges.length > 1 && (
        <div className="shrink-0 bg-white border-b border-zinc-200/70 px-3 py-2 flex gap-1.5 overflow-x-auto no-scrollbar">
          {exchanges.map((ex) => {
            const other =
              ex.requester_id === CURRENT_USER_ID ? ex.owner : ex.requester;
            const active = ex.id === currentExchange?.id;
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => onSelectExchange(ex.id)}
                className={`h-8 px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#6D5DFB] text-white'
                    : 'bg-zinc-100 text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {other?.display_name ?? '상대'} ·{' '}
                {ex.talent?.title?.slice(0, 10) ?? '재능'}
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="flex-1 overflow-y-auto">
          <ChatSkeleton />
        </div>
      ) : !currentExchange ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <p className="text-sm font-bold text-zinc-800">
            진행 중인 교환 채팅이 없어요
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            홈 피드에서 원하는 재능을 선택해 교환을 신청해 보세요.
          </p>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-3">
            {/* Exchange Summary & Scope Checklist Card */}
            <section className="rounded-2xl bg-white p-3.5 border border-zinc-200/80 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#6D5DFB]">
                    {currentExchange.exchange_type === 'tp'
                      ? `${currentExchange.tp_amount} TP 교환`
                      : '1:1 재능 교환'}
                  </p>
                  <h2 className="text-[13px] font-bold text-zinc-900 truncate mt-0.5">
                    {currentExchange.talent?.title ?? '캠퍼스 재능 교환'}
                  </h2>
                </div>
                <span className="shrink-0 text-[11px] font-semibold text-zinc-500 tabular-nums">
                  체크 {checklist.filter((c) => c.is_checked).length}/
                  {checklist.length}
                </span>
              </div>

              {/* Scope Checklist Items */}
              {checklist.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-zinc-100">
                  {checklist.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleToggleChecklist(item)}
                      className="w-full min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F7F7FB] hover:bg-zinc-100 flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                    >
                      <span
                        className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
                          item.is_checked
                            ? 'bg-[#20C997] border-[#20C997] text-white'
                            : 'bg-white border-zinc-300'
                        }`}
                      >
                        {item.is_checked && <Check className="w-3 h-3" />}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          item.is_checked
                            ? 'text-zinc-500 line-through'
                            : 'text-zinc-800'
                        }`}
                      >
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Action Buttons: Start Exchange & Complete/Settle */}
              <div className="flex gap-2 pt-1">
                {currentExchange.status !== 'in_progress' && !isSettled && (
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={handleStartExchange}
                    className="flex-1 h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{updatingStatus ? '변경 중...' : '교환 시작하기'}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={settling || isSettled}
                  onClick={handleSettleExchange}
                  className={`flex-1 h-10 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    isSettled
                      ? 'bg-[#20C997]/15 text-[#0E9F72] cursor-default'
                      : isMyDone
                      ? 'bg-[#6D5DFB]/15 text-[#6D5DFB]'
                      : 'bg-[#6D5DFB] hover:bg-[#5D4CEB] text-white'
                  }`}
                >
                  {isSettled ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>정산 완료됨</span>
                    </>
                  ) : (
                    <>
                      <Coins className="w-3.5 h-3.5" />
                      <span>
                        {settling
                          ? '정산 처리 중...'
                          : isMyDone
                          ? '정산 다시 확인하기'
                          : '교환 완료 & 정산하기'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </section>

            {/* Messages List */}
            <div className="space-y-2.5 pt-1">
              {messages.map((msg) => {
                const isMine = msg.sender_id === CURRENT_USER_ID;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isMine ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed break-keep ${
                        isMine
                          ? 'bg-[#6D5DFB] text-white rounded-br-md'
                          : 'bg-white text-zinc-900 border border-zinc-200/80 rounded-bl-md'
                      }`}
                    >
                      {msg.body}
                    </div>
                    <span className="mt-1 px-1 text-[10px] text-zinc-400 tabular-nums">
                      {formatTimeOnly(msg.created_at)}
                    </span>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSendMessage}
            className="shrink-0 p-3 bg-white border-t border-zinc-200/80 flex items-center gap-2"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="학우에게 메시지를 보내세요..."
              className="flex-1 h-11 px-3.5 rounded-2xl bg-[#F7F7FB] border border-zinc-200 text-[13px] focus:outline-none focus:border-[#6D5DFB]"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="메시지 전송"
              className="w-11 h-11 rounded-2xl bg-[#6D5DFB] hover:bg-[#5D4CEB] disabled:bg-zinc-200 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </>
      )}
    </div>
  );
}
