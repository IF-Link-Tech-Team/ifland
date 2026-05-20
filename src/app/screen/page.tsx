"use client";

import { useState, useEffect, useRef } from "react";
import type { Team } from "@/types";

const STATUS_GROUPS = ["头脑风暴中", "开发中", "Demo提交"] as const;

const STATUS_COLORS: Record<string, string> = {
  "头脑风暴中": "border-sky-500/40 bg-sky-500/10 text-sky-400",
  "开发中": "border-amber-500/40 bg-amber-500/10 text-amber-400",
  "Demo提交": "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
};

function CountdownTimer({ endTime }: { endTime: string }) {
  const [remaining, setRemaining] = useState("");

  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      const end = new Date(endTime).getTime();
      const diff = end - now;

      if (diff <= 0) {
        setRemaining("比赛已结束");
        return;
      }

      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setRemaining(
        `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
      );
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [endTime]);

  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
        距离比赛结束
      </p>
      <p className="text-6xl md:text-8xl lg:text-[10rem] font-mono font-bold tabular-nums text-primary text-glow leading-none">
        {remaining}
      </p>
    </div>
  );
}

function TeamCard({ team }: { team: Team }) {
  return (
    <div
      className={`rounded-lg border p-4 ${STATUS_COLORS[team.status] ?? "border-border bg-card"}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-bold text-foreground">{team.name}</p>
          {team.slogan && (
            <p className="truncate text-xs text-muted-foreground italic">
              &ldquo;{team.slogan}&rdquo;
            </p>
          )}
        </div>
        <span className="shrink-0 rounded-full bg-card px-2 py-0.5 text-xs border border-border">
          {team.memberIds.length}/3
        </span>
      </div>
    </div>
  );
}

export default function ScreenPage() {
  const [notice, setNotice] = useState("");
  const [endTime, setEndTime] = useState("");
  const [teams, setTeams] = useState<Team[]>([]);

  const fetchAll = async () => {
    try {
      const [statusRes, teamsRes] = await Promise.all([
        fetch("/api/system/status"),
        fetch("/api/screen/teams"),
      ]);

      const statusBody = await statusRes.json();
      if (statusBody.ok) {
        setNotice(statusBody.data.marqueeNotice || "");
        setEndTime(statusBody.data.endTime || "");
      }

      const teamsBody = await teamsRes.json();
      if (teamsBody.ok) {
        setTeams(teamsBody.data);
      }
    } catch {
      /* 静默失败 */
    }
  };

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 5000);
    return () => clearInterval(interval);
  }, []);

  const grouped = STATUS_GROUPS.map((status) => ({
    status,
    teams: teams.filter((t) => t.status === status),
  }));

  return (
    <main className="min-h-screen bg-background">
      {notice && (
        <div className="overflow-hidden border-b border-destructive/30 bg-destructive/90">
          <div className="animate-marquee whitespace-nowrap py-3 text-center text-lg font-bold text-destructive-foreground">
            {notice}
          </div>
        </div>
      )}

      <div className="px-4 py-8 lg:px-12 lg:py-10">
        <div className="mb-10 flex flex-col items-center">
          <CountdownTimer endTime={endTime} />
        </div>

        <div className="mx-auto max-w-7xl">
          <h2 className="mb-6 text-center text-2xl font-bold text-primary text-glow lg:text-3xl">
            全场队伍状态
          </h2>

          <div className="grid gap-6 lg:grid-cols-3">
            {grouped.map((group) => (
              <div key={group.status} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                    {group.status}
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    {group.teams.length} 队
                  </span>
                </div>
                {group.teams.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    暂无队伍
                  </p>
                ) : (
                  group.teams.map((team) => (
                    <TeamCard key={team.teamId} team={team} />
                  ))
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
