interface AvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  verified?: boolean;
}

const AVATAR_TONES = [
  'bg-[#6D5DFB]/12 text-[#6D5DFB]',
  'bg-[#20C997]/15 text-[#0E9F72]',
  'bg-indigo-100 text-indigo-700',
  'bg-teal-100 text-teal-700',
  'bg-amber-100 text-amber-800',
];

export function Avatar({ name, avatarUrl, size = 'md', verified }: AvatarProps) {
  const dims =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
      ? 'w-14 h-14 text-lg'
      : 'w-10 h-10 text-sm';

  const charCode = name ? name.charCodeAt(0) : 0;
  const tone = AVATAR_TONES[charCode % AVATAR_TONES.length];
  const initial = name?.trim().slice(0, 1) || '?';

  return (
    <div className="relative shrink-0">
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={name}
          referrerPolicy="no-referrer"
          className={`${dims} rounded-full object-cover border border-zinc-200`}
        />
      ) : (
        <div
          className={`${dims} ${tone} rounded-full flex items-center justify-center font-bold border border-black/5`}
        >
          {initial}
        </div>
      )}
      {verified && (
        <span
          title="학교 인증 완료"
          className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#20C997] border-2 border-white flex items-center justify-center"
        >
          <svg
            viewBox="0 0 12 12"
            fill="none"
            className="w-2.5 h-2.5 text-white"
            aria-hidden="true"
          >
            <path
              d="M2.5 6.2L4.8 8.5L9.5 3.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      )}
    </div>
  );
}
