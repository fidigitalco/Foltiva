import { Composition } from "remotion";
import { Story, durationFor } from "./Story";

const size = { fps: 30, width: 1080, height: 1920 } as const;

export const RemotionRoot = () => (
  <>
    <Composition
      id="StoryAZ"
      component={Story}
      durationInFrames={durationFor("story")}
      {...size}
      defaultProps={{ lang: "az" as const, variant: "story" as const }}
    />
    <Composition
      id="StoryEN"
      component={Story}
      durationInFrames={durationFor("story")}
      {...size}
      defaultProps={{ lang: "en" as const, variant: "story" as const }}
    />
    <Composition
      id="ShortAZ"
      component={Story}
      durationInFrames={durationFor("short")}
      {...size}
      defaultProps={{ lang: "az" as const, variant: "short" as const }}
    />
    <Composition
      id="ShortEN"
      component={Story}
      durationInFrames={durationFor("short")}
      {...size}
      defaultProps={{ lang: "en" as const, variant: "short" as const }}
    />
  </>
);
