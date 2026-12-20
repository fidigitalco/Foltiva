# Foltiva social videos

Separate Remotion project for Foltiva's marketing videos. It isn't part of the app: the root `tsconfig`, ESLint and Metro
configs ignore this folder.

| Composition | Use | Output |
| --- | --- | --- |
| `StoryAZ`, `StoryEN` | Instagram story / highlight | `store/instagram/foltiva-highlight-{az,en}.mp4` |
| `ShortAZ`, `ShortEN` | YouTube Shorts, TikTok (hook first, Google Play call to action) | `store/youtube/foltiva-short-{az,en}.mp4` |

All texts live in `src/Story.tsx` (`SCENES`, `COPY`). The phone images in `public/` are crops of
`store/google-play/{az,en}/phone-0N.png`.

```bash
cd video-renderer
npm install
npx remotion studio                                    # preview
npx remotion render ShortAZ out/short-az.mp4 --codec=h264 --crf=18 --color-space=bt709
```
