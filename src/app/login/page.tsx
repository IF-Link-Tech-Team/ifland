"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  const [builderId, setBuilderId] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { setUser } = useAuth();

  const handleLogin = async () => {
    if (!builderId.trim()) {
      toast.error("请输入 Builder 号");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ builderId: builderId.trim() }),
      });

      const data = await res.json();

      if (!res.ok || data.ok === false) {
        toast.error(data.error || "登录失败");
        return;
      }

      setUser(data);
      toast.success("登录成功");
      router.push("/dashboard");
    } catch {
      toast.error("网络错误，请重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm border-border bg-card">
        <CardHeader>
          <CardTitle className="text-center text-2xl text-primary text-glow">
            选手登录
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            placeholder="输入 Builder 号（如 111）"
            value={builderId}
            onChange={(e) => setBuilderId(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleLogin()}
            className="bg-input text-foreground"
            disabled={loading}
          />
          <Button
            className="w-full"
            onClick={handleLogin}
            disabled={loading}
          >
            {loading ? "登录中..." : "进入系统"}
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
