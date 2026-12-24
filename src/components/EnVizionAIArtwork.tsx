import React from "react";
import Svg, { Circle, G, Path } from "react-native-svg";

/** The two people from the EnVizion Life logo. Decorative: screens name themselves in text. */
export function EnVizionFigures({ width, left, right }: { width: number; left: string; right: string }) {
  return (
    <Svg width={width} height={width * 0.875} viewBox="900 110 960 840"
      accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <G fill={left}>
        <Circle cx={1171} cy={325} r={75} />
        <Path d="M905 365C960 345 1120 410 1219 484C1270 360 1330 240 1395 175C1420 145 1430 130 1451 119C1400 190 1395 260 1380 360C1345 590 1320 800 1154 944C1175 820 1190 740 1160 640C1120 510 1030 435 905 365Z" />
      </G>
      <G fill={right}>
        <Circle cx={1682} cy={392} r={68} />
        <Path d="M1486 127C1545 200 1575 380 1593 501C1680 480 1770 488 1855 515C1700 535 1640 570 1575 650C1520 720 1500 800 1484 895L1477 895C1460 800 1448 770 1451 660C1455 480 1500 300 1486 127Z" />
      </G>
    </Svg>
  );
}
