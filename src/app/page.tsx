import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6">
      <div className="flex flex-col items-center gap-8">
        <h1 className="text-4xl font-bold text-glow text-primary">
          黑客松现场系统
        </h1>
        <p className="text-muted-foreground text-lg">Phase 1 — 本地 Mock 开发期</p>
        <div className="flex gap-4">
          <Link
            href="/login"
            className="rounded-lg border border-primary/30 bg-card px-6 py-3 text-primary transition-all hover:border-primary hover:shadow-[0_0_15px_hsl(var(--primary)/0.3)]"
          >
            选手登录
          </Link>
          <Link
            href="/screen"
            className="rounded-lg border bg-card px-6 py-3 text-foreground transition-all hover:border-primary/50"
          >
            大屏展示
          </Link>
        </div>
      </div>
    </main>
  );
}
