"use client";

import { Card, CardContent } from "@/components/ui/card";
import { getRoleLabel } from "@/lib/roles";

const ROLE_COLORS: Record<string, string> = {
  NAVIGATOR: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  WEAVER: "bg-violet-500/15 text-violet-400 border-violet-500/30",
  LINKER: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  ARTIFICER: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  ANOMALY: "bg-rose-500/15 text-rose-400 border-rose-500/30",
};

interface PersonalCardProps {
  name: string;
  builderId: string;
  phone: string;
  role: string;
  bio: string;
  avatar: string | null;
}

export default function PersonalCard({
  name,
  builderId,
  phone,
  role,
  bio,
  avatar,
}: PersonalCardProps) {
  const avatarUrl =
    avatar && avatar.length > 0
      ? avatar
      : `https://api.dicebear.com/7.x/initials/svg?seed=${builderId}`;

  return (
    <Card className="border-border bg-card">
      <CardContent className="flex flex-col items-center gap-4 p-6">
        <img
          src={avatarUrl}
          alt={name}
          className="h-20 w-20 rounded-full border-2 border-primary/30"
        />
        <h2 className="text-xl font-bold text-foreground">{name}</h2>
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground">
          <span className="rounded bg-secondary px-2 py-0.5">
            #{builderId}
          </span>
          <span className="rounded bg-secondary px-2 py-0.5">
            {phone}
          </span>
        </div>
        <span
          className={`rounded-full border px-3 py-0.5 text-xs ${ROLE_COLORS[role] ?? "bg-secondary text-muted-foreground border-border"}`}
        >
          {getRoleLabel(role)}
        </span>
        {bio && (
          <p className="text-center text-sm italic text-muted-foreground">
            &ldquo;{bio}&rdquo;
          </p>
        )}
      </CardContent>
    </Card>
  );
}
