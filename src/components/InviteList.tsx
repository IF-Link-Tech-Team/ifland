"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface Invite {
  teamId: string;
  teamName: string;
  captainName: string;
}

export default function InviteList({ onRefresh }: { onRefresh?: () => void }) {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const fetchInvites = useCallback(async () => {
    try {
      const res = await fetch("/api/team/invites/received");
      const body = await res.json();
      if (body.ok) {
        setInvites((prev) => {
          if (JSON.stringify(prev) !== JSON.stringify(body.data)) {
            return body.data;
          }
          return prev;
        });
      }
    } catch {
      /* 静默失败 */
    }
  }, []);

  useEffect(() => {
    fetchInvites();
    const interval = setInterval(fetchInvites, 5000);
    return () => clearInterval(interval);
  }, [fetchInvites]);

  const handleAccept = async (teamId: string) => {
    setLoadingId(teamId);
    try {
      const res = await fetch("/api/team/invite/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamId }),
      });
      const body = await res.json();
      if (body.ok) {
        toast.success("已加入队伍");
        setInvites((prev) => prev.filter((i) => i.teamId !== teamId));
        onRefreshRef.current?.();
      } else {
        toast.error(body.error || "操作失败");
      }
    } catch {
      toast.error("网络错误");
    } finally {
      setLoadingId(null);
    }
  };

  const handleReject = async (teamId: string) => {
    setLoadingId(teamId);
    try {
      const res = await fetch("/api/team/invite/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamId }),
      });
      const body = await res.json();
      if (body.ok) {
        toast.success("已拒绝邀请");
        setInvites((prev) => prev.filter((i) => i.teamId !== teamId));
      } else {
        toast.error(body.error || "操作失败");
      }
    } catch {
      toast.error("网络错误");
    } finally {
      setLoadingId(null);
    }
  };

  if (invites.length === 0) return null;

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle className="text-lg">收到的邀请</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {invites.map((invite) => (
          <div
            key={invite.teamId}
            className="flex items-center justify-between rounded-lg border border-border bg-secondary/50 p-3"
          >
            <div>
              <p className="font-medium text-foreground">{invite.teamName}</p>
              <p className="text-xs text-muted-foreground">
                队长：{invite.captainName}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleReject(invite.teamId)}
                disabled={loadingId === invite.teamId}
              >
                拒绝
              </Button>
              <Button
                size="sm"
                onClick={() => handleAccept(invite.teamId)}
                disabled={loadingId === invite.teamId}
              >
                同意
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
