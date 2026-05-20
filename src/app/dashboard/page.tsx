"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Home } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import PersonalCard from "@/components/PersonalCard";
import InviteList from "@/components/InviteList";
import TeamPanel from "@/components/TeamPanel";
import RedBanner from "@/components/RedBanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import type { User, Team } from "@/types";

interface TeamMember {
  builderId: string;
  name: string;
  role: string;
}

export default function DashboardPage() {
  const { user: ctxUser, setUser, logout } = useAuth();
  const router = useRouter();
  const [fullUser, setFullUser] = useState<User | null>(null);
  const [team, setTeam] = useState<Team | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const [inviteTarget, setInviteTarget] = useState("");
  const [inviting, setInviting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const userRes = await fetch("/api/user/me");

      if (userRes.status === 401) {
        setUser(null);
        router.push("/login");
        return;
      }

      const userBody = await userRes.json();
      if (!userBody.ok) {
        setUser(null);
        router.push("/login");
        return;
      }

      const u: User = userBody.data;
      setFullUser(u);

      if (!ctxUser || ctxUser.builderId !== u.builderId) {
        setUser({
          builderId: u.builderId,
          name: u.name,
          role: u.role,
          teamId: u.teamId,
        });
      }

      if (u.teamId) {
        const teamRes = await fetch(`/api/team/detail?teamId=${encodeURIComponent(u.teamId)}`);
        const teamBody = await teamRes.json();
        if (teamBody.ok && teamBody.data) {
          const t: Team = teamBody.data;
          setTeam(t);
          const members: TeamMember[] = [];
          for (const mid of t.memberIds) {
            if (mid === u.builderId) {
              members.push({ builderId: u.builderId, name: u.name, role: u.role });
            } else {
              members.push({
                builderId: mid,
                name: `选手(${mid})`,
                role: "",
              });
            }
          }
          setTeamMembers(members);
        } else {
          setTeam(null);
          setTeamMembers([]);
        }
      } else {
        setTeam(null);
        setTeamMembers([]);
      }
    } finally {
      setLoading(false);
    }
  }, [router, setUser, ctxUser]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [fetchData, refreshKey]);

  const handleRefresh = () => setRefreshKey((k) => k + 1);

  const handleFreeAgentInvite = async () => {
    if (!inviteTarget.trim()) return;
    setInviting(true);
    try {
      const res = await fetch("/api/team/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetBuilderId: inviteTarget.trim() }),
      });
      const body = await res.json();
      if (body.ok) {
        toast.success("组队邀请已发送");
        setInviteTarget("");
        handleRefresh();
      } else {
        toast.error(body.error || "邀请失败");
      }
    } catch {
      toast.error("网络错误");
    } finally {
      setInviting(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <p className="text-muted-foreground">加载中...</p>
      </main>
    );
  }

  if (!fullUser) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <p className="text-muted-foreground">无法加载用户信息</p>
      </main>
    );
  }

  const isFreeAgent = !fullUser.teamId;

  return (
    <main className="min-h-screen">
      <RedBanner />

      <div className="mx-auto max-w-md px-4 py-6 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-primary text-glow">
            我的大厅
          </h1>
          <div className="flex items-center gap-2">
            <Button
              size="icon"
              variant="outline"
              onClick={() => window.open("/screen", "_blank")}
              title="大屏展示"
            >
              <Home className="size-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={logout}>
              退出
            </Button>
          </div>
        </div>

        <InviteList onRefresh={handleRefresh} />

        <PersonalCard
          name={fullUser.name}
          builderId={fullUser.builderId}
          phone={fullUser.phone}
          role={fullUser.role}
          bio={fullUser.bio}
          avatar={fullUser.avatar}
        />

        {isFreeAgent && (
          <Card className="border-border bg-card">
            <CardContent className="flex gap-2 p-4">
              <Input
                placeholder="输入 Builder 号发起组队"
                value={inviteTarget}
                onChange={(e) => setInviteTarget(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleFreeAgentInvite()}
                disabled={inviting}
                className="bg-input text-foreground"
              />
              <Button onClick={handleFreeAgentInvite} disabled={inviting}>
                发起组队
              </Button>
            </CardContent>
          </Card>
        )}

        {!isFreeAgent && team && (
          <TeamPanel
            team={team}
            members={teamMembers}
            currentBuilderId={fullUser.builderId}
            currentTeamId={fullUser.teamId!}
            onRefresh={handleRefresh}
          />
        )}
      </div>
    </main>
  );
}
