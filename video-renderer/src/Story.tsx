import {
  AbsoluteFill,
  CanvasImage,
  Easing,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";

const FONT =
  "-apple-system, 'SF Pro Display', 'Helvetica Neue', Helvetica, Arial, sans-serif";
const ACCENT = "#31D6A0";
const DARK = "#101211";
const ease = Easing.bezier(0.16, 1, 0.3, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export type Lang = "az" | "en";
/** story: Instagram story / highlight. short: YouTube Shorts and TikTok (hook first, store call to action at the end). */
export type Variant = "story" | "short";

type SceneProps = {
  readonly line1: string;
  readonly line2: string;
  readonly sub: string;
  readonly image: string;
};

const Headline = ({ line1, line2, sub }: Omit<SceneProps, "image">) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        top: 290,
        left: 80,
        right: 80,
        textAlign: "center",
        fontFamily: FONT,
      }}
    >
      <div
        style={{
          fontSize: 92,
          fontWeight: 800,
          letterSpacing: -2.5,
          lineHeight: 1.04,
          color: "#121413",
          opacity: interpolate(frame, [3, 16], [0, 1], clamp),
          translate: interpolate(frame, [3, 20], ["0px 36px", "0px 0px"], {
            ...clamp,
            easing: ease,
          }),
        }}
      >
        {line1}
        <br />
        <span style={{ color: "#8E9491" }}>{line2}</span>
      </div>
      <div
        style={{
          marginTop: 26,
          fontSize: 44,
          fontWeight: 500,
          lineHeight: 1.25,
          color: "#5C6260",
          opacity: interpolate(frame, [10, 24], [0, 1], clamp),
          translate: interpolate(frame, [10, 28], ["0px 24px", "0px 0px"], {
            ...clamp,
            easing: ease,
          }),
        }}
      >
        {sub}
      </div>
    </div>
  );
};

const Phone = ({ image }: { readonly image: string }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return (
    <div
      style={{
        position: "absolute",
        top: 700,
        left: 110,
        width: 860,
        height: 1415,
        maskImage:
          "linear-gradient(to right, transparent 0, #000 40px, #000 820px, transparent 860px), linear-gradient(to bottom, transparent 0, #000 30px)",
        maskComposite: "intersect",
        WebkitMaskComposite: "source-in",
        translate: interpolate(
          frame,
          [0, 26, durationInFrames],
          ["0px 220px", "0px 0px", "0px -60px"],
          { ...clamp, easing: ease },
        ),
        opacity: interpolate(frame, [0, 10], [0, 1], clamp),
      }}
    >
      <CanvasImage src={staticFile(image)} style={{ width: 860, height: 1415 }} />
    </div>
  );
};

const Scene = ({ line1, line2, sub, image }: SceneProps) => (
  <AbsoluteFill
    style={{
      background: "linear-gradient(180deg, #FAFBFB 0%, #F2F3F4 55%, #EEEFF0 100%)",
    }}
  >
    <Phone image={image} />
    <Headline line1={line1} line2={line2} sub={sub} />
  </AbsoluteFill>
);

const Glow = ({ top }: { readonly top: number }) => (
  <div
    style={{
      position: "absolute",
      left: -200,
      right: -200,
      top,
      height: 900,
      background:
        "radial-gradient(closest-side, rgba(49,214,160,0.22), rgba(49,214,160,0) 70%)",
    }}
  />
);

type BrandProps = {
  readonly title: string;
  readonly sub: string;
  readonly chips?: readonly string[];
  readonly cta?: string;
};

const Brand = ({ title, sub, chips, cta }: BrandProps) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{ backgroundColor: DARK, fontFamily: FONT, alignItems: "center" }}
    >
      <Glow top={520} />
      <CanvasImage
        src={staticFile("icon.png")}
        style={{
          position: "absolute",
          top: 600,
          width: 300,
          height: 300,
          borderRadius: 68,
          boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
          scale: interpolate(frame, [0, 22], [0.6, 1], {
            ...clamp,
            easing: Easing.spring({ damping: 12 }),
            output: "perceptual-scale",
          }),
          opacity: interpolate(frame, [0, 8], [0, 1], clamp),
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 960,
          left: 80,
          right: 80,
          textAlign: "center",
          color: "#FFFFFF",
          fontSize: 120,
          fontWeight: 800,
          letterSpacing: -3,
          opacity: interpolate(frame, [8, 22], [0, 1], clamp),
          translate: interpolate(frame, [8, 26], ["0px 30px", "0px 0px"], {
            ...clamp,
            easing: ease,
          }),
        }}
      >
        {title}
      </div>
      <div
        style={{
          position: "absolute",
          top: 1120,
          left: 80,
          right: 80,
          textAlign: "center",
          color: ACCENT,
          fontSize: 50,
          fontWeight: 600,
          opacity: interpolate(frame, [16, 30], [0, 1], clamp),
        }}
      >
        {sub}
      </div>
      {chips ? (
        <div
          style={{
            position: "absolute",
            top: 1250,
            left: 80,
            right: 80,
            display: "flex",
            justifyContent: "center",
            gap: 18,
            flexWrap: "wrap",
          }}
        >
          {chips.map((chip, i) => (
            <div
              key={chip}
              style={{
                padding: "16px 30px",
                borderRadius: 999,
                border: "2px solid rgba(255,255,255,0.16)",
                backgroundColor: "rgba(255,255,255,0.06)",
                color: "#E9ECEB",
                fontSize: 44,
                fontWeight: 600,
                opacity: interpolate(frame, [24 + i * 5, 36 + i * 5], [0, 1], clamp),
                translate: interpolate(
                  frame,
                  [24 + i * 5, 40 + i * 5],
                  ["0px 24px", "0px 0px"],
                  { ...clamp, easing: ease },
                ),
              }}
            >
              {chip}
            </div>
          ))}
        </div>
      ) : null}
      {cta ? (
        <div
          style={{
            position: "absolute",
            top: 1400,
            padding: "26px 54px",
            borderRadius: 999,
            backgroundColor: ACCENT,
            color: DARK,
            fontSize: 50,
            fontWeight: 800,
            opacity: interpolate(frame, [40, 52], [0, 1], clamp),
            scale: interpolate(frame, [40, 58], [0.85, 1], {
              ...clamp,
              easing: Easing.spring({ damping: 14 }),
              output: "perceptual-scale",
            }),
          }}
        >
          {cta}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/** Opening question for Shorts: the first second decides whether people swipe away. */
const Hook = ({ text }: { readonly text: string }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: DARK, fontFamily: FONT }}>
      <Glow top={560} />
      <div
        style={{
          position: "absolute",
          top: 640,
          left: 90,
          right: 90,
          textAlign: "center",
          color: "#FFFFFF",
          fontSize: 112,
          fontWeight: 800,
          letterSpacing: -3,
          lineHeight: 1.08,
          opacity: interpolate(frame, [0, 6], [0, 1], clamp),
          scale: interpolate(frame, [0, 16], [0.92, 1], {
            ...clamp,
            easing: ease,
            output: "perceptual-scale",
          }),
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};

const SCENES: Record<Lang, readonly SceneProps[]> = {
  az: [
    { line1: "Bütün kartların", line2: "bir yerdə", sub: "Bonus, endirim və üzvlük kartları telefonunda.", image: "az-phone-1.png" },
    { line1: "Siyahını qur,", line2: "qiyməti bil", sub: "Son qiymətlər çeklərindən, kart kassada hazır.", image: "az-phone-2.png" },
    { line1: "Kassada", line2: "bir toxunuşla", sub: "Barkod tam ekran açılır, parlaqlıq özü artır.", image: "az-phone-3.png" },
    { line1: "Çeklərini saxla,", line2: "xərcini gör", sub: "Mağaza və kateqoriya üzrə aylıq xərclər.", image: "az-phone-4.png" },
    { line1: "Qiymət artımını", line2: "dərhal gör", sub: "Hər məhsulun qiymət tarixçəsi.", image: "az-phone-5.png" },
    { line1: "Kart əlavə etmək", line2: "saniyələr çəkir", sub: "Kamera, şəkil və ya nömrə ilə.", image: "az-phone-6.png" },
    { line1: "Hesab yoxdur.", line2: "Məlumat səndə qalır.", sub: "Reklam yoxdur, izləmə yoxdur.", image: "az-phone-7.png" },
  ],
  en: [
    { line1: "All your cards", line2: "in one place", sub: "Loyalty, discount and membership cards on your phone.", image: "en-phone-1.png" },
    { line1: "Plan your list,", line2: "know the price", sub: "Last prices from your receipts, card ready at checkout.", image: "en-phone-2.png" },
    { line1: "At checkout", line2: "in one tap", sub: "Full-screen barcode, brightness goes up on its own.", image: "en-phone-3.png" },
    { line1: "Keep receipts,", line2: "see your spending", sub: "Monthly spending by store and category.", image: "en-phone-4.png" },
    { line1: "Spot price rises", line2: "right away", sub: "Price history for every product.", image: "en-phone-5.png" },
    { line1: "Add a card", line2: "in seconds", sub: "With the camera, a photo or the number.", image: "en-phone-6.png" },
    { line1: "No account.", line2: "Your data stays yours.", sub: "No ads, no tracking.", image: "en-phone-7.png" },
  ],
};

const COPY = {
  az: {
    intro: "Kartlar · Siyahı · Çeklər",
    hook: "Bonus kartın yenə evdə qaldı?",
    outro: "Kart Cüzdanı",
    chips: ["Hesabsız", "Oflayn", "Reklamsız"],
    cta: "Google Play-də pulsuz",
  },
  en: {
    intro: "Cards · Lists · Receipts",
    hook: "Forgot your loyalty card again?",
    outro: "Card Wallet",
    chips: ["No account", "Offline", "No ads"],
    cta: "Free on Google Play",
  },
} as const;

export const INTRO = 75;
export const SCENE = 84;
export const OUTRO = 110;
export const SHORT_OUTRO = 135;
export const T = 12;
const SCENE_COUNT = SCENES.az.length;

export const durationFor = (variant: Variant) =>
  INTRO +
  SCENE_COUNT * SCENE +
  (variant === "short" ? SHORT_OUTRO : OUTRO) -
  (SCENE_COUNT + 1) * T;

type StoryProps = { readonly lang: Lang; readonly variant: Variant };

export const Story = ({ lang, variant }: StoryProps) => {
  const copy = COPY[lang];
  const timing = linearTiming({ durationInFrames: T });
  const short = variant === "short";
  return (
    <TransitionSeries>
      <TransitionSeries.Sequence name={short ? "Hook" : "Intro"} durationInFrames={INTRO}>
        {short ? <Hook text={copy.hook} /> : <Brand title="Foltiva" sub={copy.intro} />}
      </TransitionSeries.Sequence>
      {SCENES[lang].flatMap((s, i) => [
        <TransitionSeries.Transition
          key={`t${i}`}
          presentation={i === 0 ? fade() : slide({ direction: "from-right" })}
          timing={timing}
        />,
        <TransitionSeries.Sequence
          key={`s${i}`}
          name={`Scene ${i + 1}`}
          durationInFrames={SCENE}
        >
          <Scene {...s} />
        </TransitionSeries.Sequence>,
      ])}
      <TransitionSeries.Transition presentation={fade()} timing={timing} />
      <TransitionSeries.Sequence name="Outro" durationInFrames={short ? SHORT_OUTRO : OUTRO}>
        <Brand
          title="Foltiva"
          sub={copy.outro}
          chips={copy.chips}
          cta={short ? copy.cta : undefined}
        />
      </TransitionSeries.Sequence>
    </TransitionSeries>
  );
};
