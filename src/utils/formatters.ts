export function formatSlotDate(iso: string | null | undefined): string {
  if (!iso) return '시간 협의';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const weekday = weekdays[date.getDay()];
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  return `${month}/${day}(${weekday}) ${hours}:${mins}`;
}

export function formatTimeOnly(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const hours = date.getHours();
  const mins = String(date.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? '오후' : '오전';
  const h12 = hours % 12 || 12;
  return `${period} ${h12}:${mins}`;
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.max(0, Math.floor(diffMs / 60000));
  if (diffMin < 1) return '방금 전';
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}시간 전`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}일 전`;
}

export function formatTp(value: number | null | undefined): string {
  const num = Number(value ?? 0);
  return Number.isInteger(num) ? `${num}.0` : num.toFixed(1);
}

export function formatKrw(value: number | null | undefined): string {
  return `${Number(value ?? 0).toLocaleString('ko-KR')}원`;
}

export function getExchangeStatusLabel(status: string): {
  label: string;
  bgClass: string;
  textClass: string;
} {
  switch (status) {
    case 'confirmed':
      return {
        label: '예약 확정',
        bgClass: 'bg-[#6D5DFB]/10',
        textClass: 'text-[#6D5DFB]',
      };
    case 'in_progress':
      return {
        label: '교환 진행 중',
        bgClass: 'bg-[#20C997]/15',
        textClass: 'text-[#0E9F72]',
      };
    case 'completed':
    case 'settled':
      return {
        label: '정산 완료',
        bgClass: 'bg-zinc-900',
        textClass: 'text-white',
      };
    case 'pending':
      return {
        label: '승인 대기',
        bgClass: 'bg-amber-50',
        textClass: 'text-amber-700',
      };
    default:
      return {
        label: status || '진행 중',
        bgClass: 'bg-zinc-100',
        textClass: 'text-zinc-700',
      };
  }
}
