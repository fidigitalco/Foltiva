import { memo, useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { CardDesign } from '@/types';
import { shade, shiftHue } from '@/utils/color';

const CARBON_BASE = '#15171A';
const AURORA_BASE = (color: string) => shade(color, -0.45);

/** The color text should be judged against for a given design (carbon is always dark). */
export const designSurfaceColor = (design: CardDesign, color: string): string => {
  if (design === 'carbon') return CARBON_BASE;
  if (design === 'aurora') return AURORA_BASE(color);
  if (design === 'gradient') return shade(color, -0.12);
  return color;
};

/**
 * Background art for non-classic card designs, drawn as vector shapes so it stays crisp at any size
 * and needs no bundled images. Classic cards keep the original sheen in CardVisual.
 */
export const CardDesignLayer = memo(({ design, color }: { design: Exclude<CardDesign, 'classic'>; color: string }) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const id = (name: string) => `${name}${uid}`;

  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice">
      {design === 'gradient' ? (
        <>
          <Defs>
            <LinearGradient id={id('g')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={shade(color, 0.28)} />
              <Stop offset="0.55" stopColor={color} />
              <Stop offset="1" stopColor={shade(color, -0.45)} />
            </LinearGradient>
            <LinearGradient id={id('s')} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.22" />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Rect width="160" height="100" fill={`url(#${id('g')})`} />
          <Rect
            x="-20"
            y="-60"
            width="200"
            height="100"
            rx="50"
            fill={`url(#${id('s')})`}
            transform="rotate(-12 80 50)"
          />
        </>
      ) : null}

      {design === 'aurora' ? (
        <>
          <Defs>
            {[
              ['a', shiftHue(shade(color, 0.1), 50)],
              ['b', shiftHue(shade(color, 0.05), -60)],
              ['c', shade(color, 0.35)],
            ].map(([key, stop]) => (
              <RadialGradient key={key} id={id(key!)} cx="0.5" cy="0.5" r="0.5">
                <Stop offset="0" stopColor={stop} stopOpacity="0.95" />
                <Stop offset="1" stopColor={stop} stopOpacity="0" />
              </RadialGradient>
            ))}
          </Defs>
          <Rect width="160" height="100" fill={AURORA_BASE(color)} />
          <Circle cx="132" cy="12" r="70" fill={`url(#${id('a')})`} />
          <Circle cx="18" cy="96" r="76" fill={`url(#${id('b')})`} />
          <Circle cx="84" cy="54" r="44" fill={`url(#${id('c')})`} />
        </>
      ) : null}

      {design === 'carbon' ? (
        <>
          <Defs>
            <LinearGradient id={id('k')} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={color} />
              <Stop offset="1" stopColor={shiftHue(color, 30)} />
            </LinearGradient>
          </Defs>
          <Rect width="160" height="100" fill={CARBON_BASE} />
          {Array.from({ length: 30 }, (_, i) => (
            <Line
              key={i}
              x1={i * 8 - 60}
              y1="0"
              x2={i * 8 + 40}
              y2="100"
              stroke="#FFFFFF"
              strokeOpacity="0.035"
              strokeWidth="3"
            />
          ))}
          <Rect x="0" y="94" width="160" height="6" fill={`url(#${id('k')})`} />
          <Circle cx="150" cy="-6" r="38" fill={color} fillOpacity="0.16" />
        </>
      ) : null}
    </Svg>
  );
});
CardDesignLayer.displayName = 'CardDesignLayer';
