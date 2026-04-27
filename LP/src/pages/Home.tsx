/*
Design direction (commit): Wa-Modern Sakura Wash
- Cream paper background (#FFF9F0) + sakura pink main (#FFB7C5)
- Brush-style headings, cozy modern UI
- Petals floating + scroll fade-in
*/

import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

import {
  Sparkles,
  ChevronRight,
  Bell,
  BookOpen,
  MapPinned,
  CheckCircle2,
  Wand2,
} from "lucide-react";

import homeShot from "@/assets/home-shot.jpg";
import f1 from "@/assets/feature-1.jpeg";
import f2 from "@/assets/feature-2.jpeg";
import f3 from "@/assets/feature-3.jpeg";

interface HomeProps {
  targetSection?: string;
}

const appName = "記憶ザクラ ～東海道五十三次満開の旅～";
const serviceUrl = "https://akiplex-studio.github.io/kioku-zakura/";

export default function Home({ targetSection }: HomeProps) {
  // Scroll to target section when URL changes (e.g., /#/features → scroll to #features)
  useEffect(() => {
    if (targetSection) {
      document.getElementById(targetSection)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [targetSection]);

  const nav = useMemo(
    () => [
      { id: "features", label: "特徴" },
      { id: "how", label: "仕組み" },
      { id: "growth", label: "桜の成長" },
      { id: "story", label: "物語" },
      { id: "dev", label: "開発" },
      { id: "cta", label: "無料で始める" },
    ],
    [],
  );

  function onCta() {
    window.open(serviceUrl, "_blank", "noreferrer");
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/75 backdrop-blur supports-[backdrop-filter]:bg-background/55">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[var(--kioku-sakura)] text-foreground shadow-paper">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="font-brush text-lg">記憶ザクラ</div>
              <div className="text-[11px] text-muted-foreground">東海道五十三次満開の旅</div>
            </div>
          </div>

          <nav className="hidden items-center gap-1 md:flex">
            {nav.slice(0, 5).map((n) => (
              <Link key={n.id} href={`/${n.id}`}>
                <Button variant="ghost" className="text-sm">
                  {n.label}
                </Button>
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">

            <Button
              onClick={onCta}
              className="bg-[var(--kioku-deep)] text-white hover:bg-[color-mix(in_oklab,var(--kioku-deep)_88%,black)]"
            >
              今すぐ無料で始める
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden wash">
        <Petals />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-5 md:grid-cols-[1.05fr_0.95fr] md:py-16">
          <div>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="flex flex-wrap items-center gap-2"
            >
              <Badge className="bg-[var(--kioku-sakura)] text-foreground">和風モダン</Badge>
              <Badge variant="outline" className="border-border/70 bg-background/50">
                英単語×桜
              </Badge>
              <Badge variant="outline" className="border-border/70 bg-background/50">
                東海道五十三次
              </Badge>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.05 }}
              className="mt-4 font-brush text-4xl leading-[1.12] sm:text-5xl"
            >
              英単語を1つ覚えるたびに
              <br />
              桜が1本咲く
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.12 }}
              className="mt-4 max-w-xl text-base text-muted-foreground sm:text-lg"
            >
              幕末の花屋の娘サクラが
              <br />
              平将門の封印のために
              <br />
              東海道五十三次を旅する
              <br />
              英単語学習アプリ
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.2 }}
              className="mt-7 flex flex-col gap-3 sm:flex-row"
            >
              <Button
                size="lg"
                onClick={onCta}
                className="bg-[var(--kioku-deep)] text-white hover:bg-[color-mix(in_oklab,var(--kioku-deep)_88%,black)]"
              >
                今すぐ無料で始める
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>

            </motion.div>

            <div className="mt-8 grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-3">
              <MiniStat title="SM-2" desc="復習を自動管理" icon={<Wand2 className="h-4 w-4" />} />
              <MiniStat title="2,743語" desc="NGSLベース" icon={<BookOpen className="h-4 w-4" />} />
              <MiniStat title="53宿場" desc="桜で満開" icon={<MapPinned className="h-4 w-4" />} />
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.75, delay: 0.08 }}
            className="relative"
          >
            <div className="absolute -inset-4 -z-10 rounded-[2.5rem] bg-[color-mix(in_oklab,var(--kioku-sakura)_38%,transparent)] blur-2xl" />
            <div className="overflow-hidden rounded-[2.4rem] border border-border/70 bg-white shadow-paper">
              <div className="bg-[color-mix(in_oklab,var(--kioku-sakura)_18%,white)] p-4">
                <img
                  src={homeShot}
                  alt={`${appName} ホーム画面スクリーンショット`}
                  className="h-[520px] w-full object-contain"
                  loading="eager"
                />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="relative">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-5 md:py-20">
          <FadeIn>
            <h2 className="font-brush text-3xl sm:text-4xl">特徴</h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              ほのぼの世界観の奥に、ちゃんと"伸びる学習設計"。
            </p>
          </FadeIn>

          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <FeatureCard
              emoji="🌸"
              title="科学的に忘れない"
              img={f1}
              desc={
                "SM-2アルゴリズムで\n復習タイミングを自動管理。\n忘れかけた頃に復習することで\n記憶がしっかり定着します。"
              }
            />
            <FeatureCard
              emoji="📚"
              title="本当に使える2,743語"
              img={f2}
              desc={
                "2億7千万語のデータから\n厳選したNGSLベースの単語リスト。\n日常会話の92%をカバー。\nこれだけ覚えれば会話できます。"
              }
            />
            <FeatureCard
              emoji="🏯"
              title="東海道を桜で染めよう"
              img={f3}
              desc={
                "全53宿場を桜で満開にする\n達成感のあるゲーム設計。\n平将門の封印という\n壮大なストーリーで旅を楽しめます。"
              }
            />
          </div>
        </div>
      </section>

      {/* How */}
      <section id="how" className="bg-secondary">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-5 md:py-20">
          <FadeIn>
            <h2 className="font-brush text-3xl sm:text-4xl">どうやって覚えるの？</h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              迷わず回せる4ステップ。答え方で復習が変わり、定着すると桜が咲きます。
            </p>
          </FadeIn>

          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <StepCard
              n={1}
              title="日本語を見て英語を思い出す"
              desc="フラッシュカード形式。まず答えを考えてから「正解を見る」"
              icon={<BookOpen className="h-4 w-4" />}
            />
            <StepCard
              n={2}
              title="4段階で正直に回答"
              desc="🌸すぐ思い出した・🙂すこし考えた・😅だいぶ考えた・❌わからない"
              icon={<CheckCircle2 className="h-4 w-4" />}
            />
            <StepCard
              n={3}
              title="復習タイミングが自動調整"
              desc="回答の自信度に応じて次の復習日が変わる。忘れかけた頃に自動で再登場"
              icon={<Bell className="h-4 w-4" />}
            />
            <StepCard
              n={4}
              title="定着するたびに桜が咲く"
              desc="復習間隔が30日以上で満開🌸、90日以上で永久定着（golden）。東海道が満開になっていく"
              icon={<Sparkles className="h-4 w-4" />}
            />
          </div>
        </div>
      </section>

      {/* Growth */}
      <section id="growth" className="relative">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-5 md:py-20">
          <FadeIn>
            <h2 className="font-brush text-3xl sm:text-4xl">桜の成長で定着度がわかる</h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              覚えたつもりを"見える化"。単語の状態が一目でわかります。
            </p>
          </FadeIn>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            <GrowthCard icon="🌱" title="学習中（初日）" desc="初めて回答した日。まずは芽吹き。" />
            <GrowthCard icon="🪴" title="初日すぐ思い出した" desc="初日に即答できた証。鉢植えに育つ。" />
            <GrowthCard icon="🌳" title="2回目以降正解" desc="連続正解で記憶が根付いてきた。" />
            <GrowthCard icon="💮" title="2週間以上先に復習" desc="インターバルが伸びてきた証拠。" />
            <GrowthCard icon="🌸" title="1ヶ月以上・満開" desc="復習間隔が30日以上。忘れにくい領域へ。" />
            <GrowthCard icon="🥀" title="要復習" desc="復習期限切れ。早めに回して復活させよう。" />
          </div>
        </div>
      </section>

      {/* Story */}
      <section id="story" className="bg-secondary">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-5 md:py-20">
          <FadeIn>
            <h2 className="font-brush text-3xl sm:text-4xl">ただの単語帳じゃない</h2>
          </FadeIn>

          <div className="mt-8 grid gap-6 md:grid-cols-[1.1fr_0.9fr] md:items-start">
            <FadeIn>
              <Card className="border-border/70 bg-background/70 p-6 shadow-paper">
                <p className="whitespace-pre-line leading-relaxed">
                  {"時は幕末。\n江戸の花屋の娘サクラは\nある日突然告げられる。\n\n『英語の秘伝書を読み解き\n　東海道五十三次に桜を咲かせよ。\n　さもなくば平将門が復活する』\n\n英単語を覚えるたびに\nサクラの力が目覚めていく。\n東海道を桜並木で染めながら\n将門の封印を完成させろ。"}
                </p>
              </Card>
            </FadeIn>

            <FadeIn delay={0.08}>
              <Card className="border-border/70 bg-white p-6 shadow-paper">
                <div className="font-brush text-2xl">コンセプト</div>
                <Separator className="my-4" />
                <ul className="space-y-3 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5">🌸</span>
                    <span>英単語を1つ覚えるたびに、桜が1本咲く</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5">🗺️</span>
                    <span>東海道五十三次を満開の桜並木にする達成感</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5">🏯</span>
                    <span>壮大なストーリーで"続く"</span>
                  </li>
                </ul>
              </Card>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* Developer */}
      <section id="dev" className="relative">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-5 md:py-20">
          <FadeIn>
            <h2 className="font-brush text-3xl sm:text-4xl">デザイナーが1週間で作りました</h2>
          </FadeIn>

          <div className="mt-8 grid gap-6 md:grid-cols-2 md:items-start">
            <FadeIn>
              <Card className="border-border/70 bg-white p-6 shadow-paper">
                <p className="whitespace-pre-line text-muted-foreground">
                  {"コードは1行も書いていません。\nClaude Codeに指示を出すだけで\nここまで作れる時代になりました。"}
                </p>
                <Separator className="my-4" />
                <ul className="space-y-2 text-sm">
                  {[
                    "2,743語の単語データを自動生成",
                    "SM-2アルゴリズムの実装",
                    "東海道五十三次のUI設計",
                    "53枚の背景画像をAI生成",
                    "全53話のストーリー執筆",
                  ].map((t) => (
                    <li key={t} className="flex items-start gap-2">
                      <span className="mt-0.5 text-[var(--kioku-deep)]">✅</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 rounded-2xl bg-[color-mix(in_oklab,var(--kioku-sakura)_28%,white)] px-4 py-3 text-sm">
                  ノーコードじゃなくて <span className="font-semibold">AIコード</span> です。
                </div>
              </Card>
            </FadeIn>

            <FadeIn delay={0.08}>
              <Card className="border-border/70 bg-background/70 p-6 shadow-paper">
                <div className="flex items-center justify-between gap-3">
                  <div className="font-brush text-2xl">実際の画面</div>
                  <Badge className="bg-[var(--kioku-sakura)] text-foreground">HOME</Badge>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  桜の進捗と宿場の達成がひと目でわかる設計。
                </p>
                <Separator className="my-4" />
                <div className="overflow-hidden rounded-[1.6rem] border border-border/70 bg-white">
                  <img src={homeShot} alt="ホーム画面スクリーンショット" className="h-[520px] w-full object-contain" loading="lazy" />
                </div>
                <div className="mt-4 grid gap-2 text-sm">
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5">🌸</span>
                    <span>宿場ごとの桜が増えていく"見える化"</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5">📍</span>
                    <span>次に進む目標が自然に決まる</span>
                  </div>
                </div>
              </Card>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section id="cta" className="relative overflow-hidden wash">
        <Petals density="light" />
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-5 md:py-20">
          <Card className="relative overflow-hidden border-border/70 bg-white/75 p-7 shadow-paper backdrop-blur sm:p-10">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_380px_at_85%_0%,color-mix(in_oklab,var(--kioku-sakura)_38%,transparent),transparent_60%)]" />
            <div className="relative flex justify-center">
              <div className="mx-auto max-w-2xl text-center">
                <div className="font-brush text-3xl sm:text-4xl">東海道を満開の桜並木にしよう</div>
                <p className="mt-3 text-muted-foreground">
                  ボタンを押すと、現在公開中のサービスページを開きます。
                </p>

                <div className="mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center sm:justify-center">
                  <Button
                    size="lg"
                    onClick={onCta}
                    className="h-12 bg-[var(--kioku-deep)] text-white hover:bg-[color-mix(in_oklab,var(--kioku-deep)_88%,black)]"
                  >
                    無料で始める
                    <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                  <Button size="lg" variant="outline" className="h-12" asChild>
                    <a href={serviceUrl} target="_blank" rel="noreferrer">
                      サービスURLを開く
                      <ChevronRight className="ml-1 h-4 w-4" />
                    </a>
                  </Button>
                </div>

                <p className="mt-4 text-xs text-muted-foreground">
                  注記：開発中につき学習データがリセットされる場合があります
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  サービスURL：{" "}
                  <a className="underline" href={serviceUrl} target="_blank" rel="noreferrer">
                    {serviceUrl}
                  </a>
                </p>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/60 bg-background">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-10 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="text-muted-foreground">© {new Date().getFullYear()} 記憶ザクラ</div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => toast.message("準備中", { description: "プライバシーポリシーのURLを設定してください。" })}
            >
              プライバシー
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => toast.message("準備中", { description: "利用規約のURLを設定してください。" })}
            >
              利用規約
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <a href={serviceUrl} target="_blank" rel="noreferrer">
                無料で始める
              </a>
            </Button>
          </div>
        </div>
      </footer>
    </div>
  );
}

function MiniStat({
  title,
  desc,
  icon,
}: {
  title: string;
  desc: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-[1.25rem] border border-border/70 bg-white/65 px-4 py-3 shadow-paper">
      <div className="flex items-start gap-2">
        <div className="mt-0.5 text-[var(--kioku-deep)]">{icon}</div>
        <div className="leading-tight">
          <div className="font-brush text-lg">{title}</div>
          <div className="text-xs text-muted-foreground">{desc}</div>
        </div>
      </div>
    </div>
  );
}

function FeatureCard({
  emoji,
  title,
  desc,
  img,
}: {
  emoji: string;
  title: string;
  desc: string;
  img: string;
}) {
  return (
    <FadeIn>
      <Card className="group overflow-hidden rounded-[1.8rem] border-border/70 bg-white/70 shadow-paper transition-transform duration-300 hover:-translate-y-1">
        <div className="p-5">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[color-mix(in_oklab,var(--kioku-sakura)_55%,white)] text-xl">
              {emoji}
            </div>
            <div className="font-brush text-2xl">{title}</div>
          </div>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
            {desc}
          </p>
        </div>
        <div className="border-t border-border/60 bg-background/60 p-3">
          <div className="overflow-hidden rounded-[1.4rem] border border-border/60 bg-white">
            <img src={img} alt={title} className="h-44 w-full object-cover sm:h-48" loading="lazy" />
          </div>
        </div>
      </Card>
    </FadeIn>
  );
}

function StepCard({
  n,
  title,
  desc,
  icon,
}: {
  n: number;
  title: string;
  desc: string;
  icon: React.ReactNode;
}) {
  return (
    <FadeIn>
      <Card className="rounded-[1.8rem] border-border/70 bg-white/70 p-5 shadow-paper">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[var(--kioku-deep)] text-white">
            {n}
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between gap-3">
              <div className="font-brush text-2xl">{title}</div>
              <div className="text-[var(--kioku-deep)]">{icon}</div>
            </div>
            <div className="mt-2 text-sm text-muted-foreground">{desc}</div>
          </div>
        </div>
      </Card>
    </FadeIn>
  );
}

function GrowthCard({
  icon,
  title,
  desc,
}: {
  icon: string;
  title: string;
  desc: string;
}) {
  return (
    <FadeIn>
      <Card className="rounded-[1.8rem] border-border/70 bg-white/70 p-6 shadow-paper">
        <div className="flex items-start gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[color-mix(in_oklab,var(--kioku-sakura)_55%,white)] text-2xl">
            {icon}
          </div>
          <div>
            <div className="font-brush text-2xl">{title}</div>
            <div className="mt-2 text-sm text-muted-foreground">{desc}</div>
          </div>
        </div>
      </Card>
    </FadeIn>
  );
}


function FadeIn({
  children,
  delay = 0,
}: {
  children: React.ReactNode;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.65, delay }}
    >
      {children}
    </motion.div>
  );
}

function Petals({ density = "normal" }: { density?: "light" | "normal" }) {
  const petals = useMemo(() => {
    const count = density === "light" ? 10 : 18;
    return new Array(count).fill(0).map((_, i) => {
      const left = Math.round(Math.random() * 100);
      const size = Math.round(10 + Math.random() * 14);
      const dur = 11 + Math.random() * 10;
      const delay = -Math.random() * dur;
      const drift = Math.round(25 + Math.random() * 90);
      const x = Math.round((Math.random() - 0.5) * 40);
      const hue = i % 3 === 0 ? "var(--kioku-gold)" : i % 2 === 0 ? "var(--kioku-deep)" : "var(--kioku-sakura)";
      const opacity = i % 3 === 0 ? 0.65 : 0.9;
      return { id: i, left, size, dur, delay, drift, x, hue, opacity };
    });
  }, [density]);

  return (
    <div className="petals" aria-hidden="true">
      {petals.map((p) => (
        <div
          key={p.id}
          className="petal"
          style={
            {
              "--left": `${p.left}%`,
              "--size": `${p.size}px`,
              "--dur": `${p.dur}s`,
              "--delay": `${p.delay}s`,
              "--drift": `${p.drift}px`,
              "--x": `${p.x}px`,
            } as React.CSSProperties
          }
        >
          <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ opacity: p.opacity }}>
            <path
              d="M32 6C22 16 14 24 14 34c0 12 9 22 18 22s18-10 18-22C50 24 42 16 32 6Z"
              fill={`color-mix(in oklab, ${p.hue} 80%, white)`}
            />
            <path
              d="M32 10C24 18 18 26 18 34c0 10 7 18 14 18s14-8 14-18c0-8-6-16-14-24Z"
              fill={`color-mix(in oklab, ${p.hue} 58%, white)`}
              opacity="0.9"
            />
          </svg>
        </div>
      ))}
    </div>
  );
}
