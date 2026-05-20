"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getRoleLabel } from "@/lib/roles";

interface TeamMember {
  builderId: string;
  name: string;
  role: string;
}

interface TeamInfo {
  teamId: string;
  name: string;
  slogan: string;
  captainId: string;
  memberIds: string[];
  pendingInvites: string[];
  status: "头脑风暴中" | "开发中" | "Demo提交";
}

interface TeamPanelProps {
  team: TeamInfo;
  members: TeamMember[];
  currentBuilderId: string;
  currentTeamId: string;
  onRefresh: () => void;
}

const STATUS_OPTIONS = ["头脑风暴中", "开发中", "Demo提交"] as const;

export default function TeamPanel({
  team,
  members,
  currentBuilderId,
  currentTeamId,
  onRefresh,
}: TeamPanelProps) {
  const isCaptain = team.captainId === currentBuilderId;
  const slotCount = team.memberIds.length + team.pendingInvites.length;
  const isFull = slotCount >= 3;

  const [inviteTarget, setInviteTarget] = useState("");
  const [inviting, setInviting] = useState(false);
  const [editName, setEditName] = useState(team.name);
  const [editSlogan, setEditSlogan] = useState(team.slogan);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveSent, setLeaveSent] = useState(false);

  const handleInvite = async () => {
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
        toast.success("邀请已发送");
        setInviteTarget("");
        onRefresh();
      } else {
        toast.error(body.error || "邀请失败");
      }
    } catch {
      toast.error("网络错误");
    } finally {
      setInviting(false);
    }
  };

  const handleSaveName = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/team/name", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamId: currentTeamId, name: editName }),
      });
      const body = await res.json();
      if (body.ok) {
        toast.success("队名已更新");
      } else {
        toast.error(body.error || "修改失败");
        setEditName(team.name);
      }
    } catch {
      toast.error("网络错误");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSlogan = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/team/slogan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamId: currentTeamId, slogan: editSlogan }),
      });
      const body = await res.json();
      if (body.ok) {
        toast.success("宣言已更新");
      } else {
        toast.error(body.error || "修改失败");
        setEditSlogan(team.slogan);
      }
    } catch {
      toast.error("网络错误");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (status: string) => {
    try {
      const res = await fetch("/api/team/status", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamId: currentTeamId, status }),
      });
      const body = await res.json();
      if (body.ok) {
        toast.success(`状态已切换为：${status}`);
        onRefresh();
      } else {
        toast.error(body.error || "修改失败");
      }
    } catch {
      toast.error("网络错误");
    }
  };

  const handleLeave = async () => {
    setLeaving(true);
    try {
      const res = await fetch("/api/team/leave-request", {
        method: "POST",
      });
      const body = await res.json();
      if (body.ok) {
        setLeaveSent(true);
        toast.success("已申请离队");
      } else {
        toast.error(body.error || "操作失败");
      }
    } catch {
      toast.error("网络错误");
    } finally {
      setLeaving(false);
    }
  };

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle className="text-lg">{team.name}</CardTitle>
        {team.slogan && (
          <p className="text-sm italic text-muted-foreground">
            &ldquo;{team.slogan}&rdquo;
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">状态：</span>
          <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-0.5 text-xs text-primary">
            {team.status}
          </span>
        </div>

        {members.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              队员（{team.memberIds.length}/3）
            </p>
            {members.map((m) => (
              <div
                key={m.builderId}
                className="flex items-center justify-between rounded-lg border border-border bg-secondary/30 px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <img
                    src={`https://api.dicebear.com/7.x/initials/svg?seed=${m.builderId}`}
                    alt={m.name}
                    className="h-7 w-7 rounded-full"
                  />
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {m.name}
                      {m.builderId === team.captainId && (
                        <span className="ml-1 text-xs text-primary">[队长]</span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      #{m.builderId} · {getRoleLabel(m.role)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {isCaptain && (
          <div className="space-y-3 border-t border-border pt-3">
            {!isFull && (
              <div className="flex gap-2">
                <Input
                  placeholder="输入 Builder 号邀请入队"
                  value={inviteTarget}
                  onChange={(e) => setInviteTarget(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleInvite()}
                  disabled={inviting}
                  className="bg-input text-foreground"
                />
                <Button size="sm" onClick={handleInvite} disabled={inviting}>
                  邀请
                </Button>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="flex-1 bg-input text-foreground"
                  disabled={saving}
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSaveName}
                  disabled={saving || editName === team.name}
                >
                  改名
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Input
                  value={editSlogan}
                  onChange={(e) => setEditSlogan(e.target.value)}
                  placeholder="一句话宣言"
                  className="flex-1 bg-input text-foreground"
                  disabled={saving}
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSaveSlogan}
                  disabled={saving || editSlogan === team.slogan}
                >
                  改宣言
                </Button>
              </div>
            </div>

            <div className="flex gap-2">
              {STATUS_OPTIONS.map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={team.status === s ? "default" : "outline"}
                  onClick={() => handleStatusChange(s)}
                  className="flex-1"
                >
                  {s}
                </Button>
              ))}
            </div>
          </div>
        )}

        {!isCaptain && (
          <div className="border-t border-border pt-3">
            <Button
              variant="outline"
              className="w-full"
              onClick={handleLeave}
              disabled={leaveSent || leaving}
            >
              {leaveSent ? "已申请离队（等待管理员处理）" : "申请离队"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
