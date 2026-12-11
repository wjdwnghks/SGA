export function HomeSkeleton() {
  return (
    <div className="px-4 py-4 space-y-4 animate-pulse">
      <div className="h-14 rounded-2xl bg-zinc-200/80" />
      <div className="space-y-2.5">
        <div className="h-5 w-36 rounded-lg bg-zinc-200/80" />
        <div className="flex gap-3 overflow-hidden">
          <div className="w-64 h-36 shrink-0 rounded-2xl bg-zinc-200/80" />
          <div className="w-56 h-36 shrink-0 rounded-2xl bg-zinc-200/70" />
        </div>
      </div>
      <div className="flex gap-2">
        <div className="h-8 w-14 rounded-xl bg-zinc-200/80" />
        <div className="h-8 w-24 rounded-xl bg-zinc-200/80" />
        <div className="h-8 w-20 rounded-xl bg-zinc-200/80" />
      </div>
      <div className="space-y-3">
        {[1, 2, 3].map((idx) => (
          <div key={idx} className="h-36 rounded-2xl bg-zinc-200/75" />
        ))}
      </div>
    </div>
  );
}

export function DetailsSkeleton() {
  return (
    <div className="px-4 py-4 space-y-4 animate-pulse">
      <div className="h-8 w-4/5 rounded-xl bg-zinc-200/80" />
      <div className="h-24 rounded-2xl bg-zinc-200/75" />
      <div className="h-20 rounded-2xl bg-zinc-200/75" />
      <div className="space-y-2">
        <div className="h-5 w-32 rounded-lg bg-zinc-200/80" />
        <div className="h-14 rounded-2xl bg-zinc-200/75" />
        <div className="h-14 rounded-2xl bg-zinc-200/75" />
      </div>
    </div>
  );
}

export function ChatSkeleton() {
  return (
    <div className="px-4 py-4 space-y-4 animate-pulse">
      <div className="h-20 rounded-2xl bg-zinc-200/80" />
      <div className="h-32 rounded-2xl bg-zinc-200/75" />
      <div className="space-y-3 pt-2">
        <div className="h-14 w-4/5 rounded-2xl bg-zinc-200/80" />
        <div className="h-14 w-3/4 ml-auto rounded-2xl bg-[#6D5DFB]/20" />
        <div className="h-12 w-2/3 rounded-2xl bg-zinc-200/80" />
      </div>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="px-4 py-4 space-y-4 animate-pulse">
      <div className="h-44 rounded-3xl bg-zinc-200/80" />
      <div className="grid grid-cols-3 gap-2.5">
        <div className="h-20 rounded-2xl bg-zinc-200/75" />
        <div className="h-20 rounded-2xl bg-zinc-200/75" />
        <div className="h-20 rounded-2xl bg-zinc-200/75" />
      </div>
      <div className="h-28 rounded-2xl bg-zinc-200/75" />
      <div className="h-36 rounded-2xl bg-zinc-200/75" />
    </div>
  );
}
