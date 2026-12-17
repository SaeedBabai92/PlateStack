/** @file Local SVG artwork for the Home cards, available without a network request. */

import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

const frame = { width: '100%', height: '100%', viewBox: '0 0 280 180', 'aria-hidden': true };

function Spark({ x, y }) {
  return (
    <Path d="M0 -12 Q1 0 10 0 Q1 1 0 12 Q-1 1 -10 0 Q-1 0 0 -12Z"
      transform={`translate(${x} ${y})`} fill="#FFFDF2" />
  );
}

export function Plate() {
  return (
    <Svg {...frame}>
      <Ellipse cx="142" cy="158" rx="93" ry="12" fill="#BDDD9E" />
      <Spark x="28" y="71" />
      <Spark x="250" y="119" />
      <G rotation={-9} origin="138,89">
        <Circle cx="139" cy="94" r="79" fill="#96B88B" />
        <Circle cx="139" cy="88" r="79" fill="#FFFEF6" />
        <Circle cx="139" cy="88" r="65" fill="#E4EBCF" stroke="#DBE3CF" strokeWidth="2" />
        <Path fill="#378552" d="M80 80Q68 49 97 51Q92 20 124 37Q147 12 156 47Q177 48 164 83L124 103Q85 115 80 80" />
        <Path fill="#A2D45B" d="M85 91Q72 69 98 68Q97 42 122 59Q143 27 147 61L120 106Z" />
        <Path d="M125 95L110 52M118 74L104 70M120 83L131 59" stroke="#286744" strokeWidth="3" fill="none" strokeLinecap="round" />
        <Path d="M133 77Q116 43 159 41Q192 34 192 61Q207 92 183 101Q149 116 133 77" fill="#FFFEF4" />
        <Circle cx="164" cy="70" r="19" fill="#F6AA28" />
        <Circle cx="161" cy="66" r="14" fill="#FFC649" />
        <Path d="M153 65Q154 60 160 59" fill="none" stroke="#FFF4AD" strokeWidth="3" strokeLinecap="round" />
        {[0, 1, 2].map((n) => (
          <Path key={n} d="M100 97 Q114 139 163 123" transform={`translate(${n * 7 - 8} ${7 - n * 9})`}
            fill="none" stroke={['#2D7446', '#78A843', '#B4D450'][n]} strokeWidth="10" strokeLinecap="round" />
        ))}
        <Circle cx="175" cy="114" r="15" fill="#CB5035" />
        <Circle cx="174" cy="111" r="14" fill="#F8734D" />
        <Circle cx="169" cy="107" r="3" fill="#FFB28A" />
        <Circle cx="108" cy="81" r="12" fill="#F4724F" />
        <Circle cx="105" cy="77" r="2.6" fill="#FFD4B3" />
      </G>
      <G rotation={14} origin="227,86" fill="none" stroke="#285D4A" strokeWidth="5" strokeLinecap="round">
        <Path d="M227 33V142M218 33V57Q218 70 227 70Q236 70 236 57V33" />
      </G>
    </Svg>
  );
}

/** Draws one end of the bar. A negative scale mirrors it on the left. */
function End({ side }) {
  return (
    <G transform={`translate(140 90) scale(${side} 1)`}>
      <Rect x="81" y="-13" width="32" height="26" rx="7" fill="#8D8ABF" />
      <Rect x="92" y="-10" width="18" height="6" rx="3" fill="#D9D9F9" />
      <Rect x="65" y="-43" width="28" height="86" rx="10" fill="#393664" />
      <Rect x="65" y="-43" width="26" height="69" rx="9" fill="#716DC0" />
      <Rect x="37" y="-58" width="34" height="116" rx="13" fill="#302C5C" />
      <Rect x="37" y="-58" width="31" height="96" rx="12" fill="#5953AA" />
      <Rect x="43" y="-52" width="18" height="11" rx="5.5" fill="#9790EB" />
      <Rect x="43" y="23" width="19" height="6" rx="3" fill="#C5F283" />
    </G>
  );
}

export function Weights() {
  return (
    <Svg {...frame}>
      <Ellipse cx="125" cy="159" rx="96" ry="10" fill="#CAC6F1" />
      <Spark x="65" y="29" />
      <Spark x="229" y="138" />
      <G rotation={-23} origin="140,90">
        <Rect x="87" y="74" width="106" height="32" rx="5" fill="#7672AF" />
        <Rect x="87" y="74" width="106" height="23" rx="5" fill="#AAA8D5" />
        <Rect x="87" y="77" width="106" height="7" rx="3.5" fill="#FCFAFF" />
        {[117, 129, 141, 153, 165].map((x) => (
          <Path key={x} d={`M${x} 88l-4 10`} stroke="#827EB7" strokeWidth="3" strokeLinecap="round" />
        ))}
        <End side={-1} />
        <End side={1} />
      </G>
    </Svg>
  );
}
