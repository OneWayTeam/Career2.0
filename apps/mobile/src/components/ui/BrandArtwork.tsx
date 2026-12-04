import React, { useId } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

export interface BrandArtworkProps {
  width?: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export interface NaviAvatarArtProps {
  size?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

function useSvgIdPrefix(prefix: string): string {
  const raw = useId();
  return `${prefix}_${raw.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

/**
 * 3D-shaded aerospace compass + orbital cobalt/raspberry trajectory ring
 * with subtle glowing starlight accents.
 */
export function WelcomeHeroArt({
  width = 116,
  height = 116,
  style,
  testID,
}: BrandArtworkProps): React.ReactElement {
  const id = useSvgIdPrefix('welcome');

  return (
    <View style={style} testID={testID} pointerEvents="none">
      <Svg width={width} height={height} viewBox="0 0 120 120">
        <Defs>
          <RadialGradient id={`${id}_glow`} cx="50%" cy="48%" r="50%">
            <Stop offset="0%" stopColor="#60B5FF" stopOpacity="0.45" />
            <Stop offset="55%" stopColor="#3B93F5" stopOpacity="0.16" />
            <Stop offset="100%" stopColor="#0A2E6E" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id={`${id}_disc`} x1="18%" y1="12%" x2="84%" y2="88%">
            <Stop offset="0%" stopColor="#3B93F5" stopOpacity="0.42" />
            <Stop offset="50%" stopColor="#143C85" stopOpacity="0.72" />
            <Stop offset="100%" stopColor="#091C45" stopOpacity="0.88" />
          </LinearGradient>
          <LinearGradient id={`${id}_rim`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.7" />
            <Stop offset="45%" stopColor="#93C5FD" stopOpacity="0.28" />
            <Stop offset="100%" stopColor="#F46296" stopOpacity="0.48" />
          </LinearGradient>
          <LinearGradient id={`${id}_orbit`} x1="0%" y1="50%" x2="100%" y2="50%">
            <Stop offset="0%" stopColor="#93C5FD" stopOpacity="0.2" />
            <Stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <Stop offset="100%" stopColor="#F46296" stopOpacity="0.95" />
          </LinearGradient>
          <LinearGradient id={`${id}_northBright`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FF6B9F" />
            <Stop offset="100%" stopColor="#E72B70" />
          </LinearGradient>
          <LinearGradient id={`${id}_northDark`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#C91D5D" />
            <Stop offset="100%" stopColor="#8F1141" />
          </LinearGradient>
          <LinearGradient id={`${id}_whiteBright`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="100%" stopColor="#DBEAFE" />
          </LinearGradient>
          <LinearGradient id={`${id}_whiteShade`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#93C5FD" />
            <Stop offset="100%" stopColor="#3B82F6" />
          </LinearGradient>
        </Defs>

        {/* Ambient radial halo */}
        <Circle cx="60" cy="60" r="56" fill={`url(#${id}_glow)`} />

        {/* Back orbital ring segment */}
        <G transform="rotate(-24 60 60)">
          <Ellipse
            cx="60"
            cy="60"
            rx="50"
            ry="19"
            fill="none"
            stroke={`url(#${id}_orbit)`}
            strokeWidth="2.4"
            strokeOpacity="0.6"
          />
        </G>

        {/* Glass aerospace compass housing */}
        <Circle
          cx="60"
          cy="60"
          r="34"
          fill={`url(#${id}_disc)`}
          stroke={`url(#${id}_rim)`}
          strokeWidth="1.6"
        />
        <Circle
          cx="60"
          cy="60"
          r="26"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.16"
          strokeWidth="1"
          strokeDasharray="3 4"
        />

        {/* Subtle frosted specular crescent at top-left */}
        <Path
          d="M 35 45 A 30 30 0 0 1 74 32"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* 3D-faceted compass star (East & West arms) */}
        <Polygon points="60,53 86,60 60,60" fill={`url(#${id}_whiteBright)`} />
        <Polygon points="60,60 86,60 60,67" fill={`url(#${id}_whiteShade)`} />
        <Polygon points="60,53 34,60 60,60" fill={`url(#${id}_whiteShade)`} />
        <Polygon points="60,60 34,60 60,67" fill={`url(#${id}_whiteBright)`} />

        {/* 3D-faceted North pointer (Raspberry) */}
        <Polygon points="60,24 53,60 60,60" fill={`url(#${id}_northBright)`} />
        <Polygon points="60,24 67,60 60,60" fill={`url(#${id}_northDark)`} />

        {/* 3D-faceted South pointer (Frosted white/ice) */}
        <Polygon points="60,96 53,60 60,60" fill={`url(#${id}_whiteShade)`} />
        <Polygon points="60,96 67,60 60,60" fill={`url(#${id}_whiteBright)`} />

        {/* Center jeweled hub */}
        <Circle cx="60" cy="60" r="6.5" fill="#FFFFFF" />
        <Circle cx="60" cy="60" r="3" fill="#005AAA" />

        {/* Front orbital highlight arc */}
        <G transform="rotate(-24 60 60)">
          <Path
            d="M 10 60 A 50 19 0 0 0 110 60"
            fill="none"
            stroke={`url(#${id}_orbit)`}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <Circle cx="99" cy="68" r="5.5" fill="#F46296" fillOpacity="0.32" />
          <Circle cx="99" cy="68" r="3" fill="#FFFFFF" />
        </G>

        {/* Starlight sparkles */}
        <Path
          d="M 22 23 L 23.8 27.2 L 28 29 L 23.8 30.8 L 22 35 L 20.2 30.8 L 16 29 L 20.2 27.2 Z"
          fill="#FFFFFF"
          fillOpacity="0.88"
        />
        <Path
          d="M 98 20 L 99.1 22.9 L 102 24 L 99.1 25.1 L 98 28 L 96.9 25.1 L 94 24 L 96.9 22.9 Z"
          fill="#93C5FD"
          fillOpacity="0.9"
        />
        <Circle cx="24" cy="92" r="2" fill="#93C5FD" fillOpacity="0.7" />
        <Circle cx="101" cy="86" r="1.8" fill="#FFFFFF" fillOpacity="0.75" />
      </Svg>
    </View>
  );
}

/**
 * Sleek aerospace shuttle gliding along a glowing cobalt-white arc
 * toward a raspberry target beacon.
 */
export function TrajectoryArt({
  width = 112,
  height = 96,
  style,
  testID,
}: BrandArtworkProps): React.ReactElement {
  const id = useSvgIdPrefix('trajectory');

  return (
    <View style={style} testID={testID} pointerEvents="none">
      <Svg width={width} height={height} viewBox="0 0 120 100">
        <Defs>
          <RadialGradient id={`${id}_beaconGlow`} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#FF6B9F" stopOpacity="0.7" />
            <Stop offset="55%" stopColor="#E72B70" stopOpacity="0.22" />
            <Stop offset="100%" stopColor="#E72B70" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id={`${id}_arc`} x1="0%" y1="100%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor="#60B5FF" stopOpacity="0.25" />
            <Stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <Stop offset="100%" stopColor="#FF6B9F" stopOpacity="1" />
          </LinearGradient>
          <LinearGradient id={`${id}_wingLight`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="100%" stopColor="#DBEAFE" />
          </LinearGradient>
          <LinearGradient id={`${id}_wingDark`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#93C5FD" />
            <Stop offset="100%" stopColor="#2563EB" />
          </LinearGradient>
          <LinearGradient id={`${id}_plume`} x1="100%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <Stop offset="50%" stopColor="#60B5FF" stopOpacity="0.55" />
            <Stop offset="100%" stopColor="#3B93F5" stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {/* Subtle geometric telemetry horizon arc */}
        <Path
          d="M 10 88 Q 62 72 112 84"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.14"
          strokeWidth="1.2"
          strokeDasharray="3 4"
        />

        {/* Soft glow under trajectory curve */}
        <Path
          d="M 14 82 C 34 74, 52 54, 96 24"
          fill="none"
          stroke="#93C5FD"
          strokeOpacity="0.22"
          strokeWidth="9"
          strokeLinecap="round"
        />

        {/* Crisp luminous trajectory arc */}
        <Path
          d="M 14 82 C 34 74, 52 54, 96 24"
          fill="none"
          stroke={`url(#${id}_arc)`}
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {/* Milestone nodes along path */}
        <Circle cx="24" cy="77" r="4" fill="#FFFFFF" fillOpacity="0.28" />
        <Circle cx="24" cy="77" r="2.2" fill="#FFFFFF" />

        <Circle cx="47" cy="61" r="4.5" fill="#93C5FD" fillOpacity="0.32" />
        <Circle cx="47" cy="61" r="2.4" fill="#FFFFFF" />

        {/* Raspberry target beacon */}
        <Circle cx="96" cy="24" r="18" fill={`url(#${id}_beaconGlow)`} />
        <Circle
          cx="96"
          cy="24"
          r="10"
          fill="none"
          stroke="#FF85B3"
          strokeOpacity="0.55"
          strokeWidth="1.4"
        />
        <Circle cx="96" cy="24" r="5.5" fill="#E72B70" />
        <Circle cx="96" cy="24" r="2.3" fill="#FFFFFF" />

        {/* Exhaust plume behind shuttle */}
        <Path d="M 55 55 L 35 68 L 43 58 Z" fill={`url(#${id}_plume)`} />

        {/* Sleek 3D-faceted aerospace shuttle */}
        <G transform="translate(68 41) rotate(-35)">
          {/* Upper bright delta wing */}
          <Polygon points="20,0 -12,-12 -6,0" fill={`url(#${id}_wingLight)`} />
          {/* Lower shaded delta wing */}
          <Polygon points="20,0 -12,12 -6,0" fill={`url(#${id}_wingDark)`} />
          {/* Center cockpit canopy */}
          <Polygon points="10,0 -2,-3.2 -4,0 -2,3.2" fill="#0A2E6E" fillOpacity="0.72" />
          {/* Specular ridge line */}
          <Line
            x1="19"
            y1="0"
            x2="-7"
            y2="0"
            stroke="#FFFFFF"
            strokeOpacity="0.9"
            strokeWidth="1.2"
          />
          {/* Raspberry wingtip accent */}
          <Polygon points="-12,-12 -7,-10 -9,-6" fill="#F46296" />
        </G>

        {/* Starlight flecks */}
        <Path
          d="M 28 24 L 29.4 27.6 L 33 29 L 29.4 30.4 L 28 34 L 26.6 30.4 L 23 29 L 26.6 27.6 Z"
          fill="#FFFFFF"
          fillOpacity="0.82"
        />
        <Circle cx="102" cy="64" r="2" fill="#FFFFFF" fillOpacity="0.6" />
        <Circle cx="60" cy="18" r="1.7" fill="#93C5FD" fillOpacity="0.75" />
      </Svg>
    </View>
  );
}

/**
 * Translucent emerald-and-cobalt geometric prism splitting light
 * into 3 layered competency rings.
 */
export function DiagnosticsArt({
  width = 108,
  height = 96,
  style,
  testID,
}: BrandArtworkProps): React.ReactElement {
  const id = useSvgIdPrefix('diagnostics');

  return (
    <View style={style} testID={testID} pointerEvents="none">
      <Svg width={width} height={height} viewBox="0 0 116 100">
        <Defs>
          <RadialGradient id={`${id}_aura`} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#6EE7B7" stopOpacity="0.45" />
            <Stop offset="55%" stopColor="#3B93F5" stopOpacity="0.18" />
            <Stop offset="100%" stopColor="#074231" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id={`${id}_prismLeft`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <Stop offset="100%" stopColor="#A7F3D0" stopOpacity="0.72" />
          </LinearGradient>
          <LinearGradient id={`${id}_prismRight`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#34D399" stopOpacity="0.85" />
            <Stop offset="100%" stopColor="#005AAA" stopOpacity="0.82" />
          </LinearGradient>
          <LinearGradient id={`${id}_prismBase`} x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor="#6EE7B7" stopOpacity="0.65" />
            <Stop offset="100%" stopColor="#3B93F5" stopOpacity="0.7" />
          </LinearGradient>
          <LinearGradient id={`${id}_ray1`} x1="0%" y1="50%" x2="100%" y2="50%">
            <Stop offset="0%" stopColor="#6EE7B7" stopOpacity="0.9" />
            <Stop offset="100%" stopColor="#6EE7B7" stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id={`${id}_ray2`} x1="0%" y1="50%" x2="100%" y2="50%">
            <Stop offset="0%" stopColor="#93C5FD" stopOpacity="0.9" />
            <Stop offset="100%" stopColor="#93C5FD" stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id={`${id}_ray3`} x1="0%" y1="50%" x2="100%" y2="50%">
            <Stop offset="0%" stopColor="#F9A8D4" stopOpacity="0.85" />
            <Stop offset="100%" stopColor="#F9A8D4" stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {/* Ambient emerald-cobalt halo */}
        <Circle cx="58" cy="52" r="46" fill={`url(#${id}_aura)`} />

        {/* 3 layered competency rings */}
        <Ellipse
          cx="58"
          cy="68"
          rx="40"
          ry="13"
          fill="none"
          stroke="#6EE7B7"
          strokeOpacity="0.55"
          strokeWidth="1.6"
        />
        <Ellipse
          cx="58"
          cy="62"
          rx="31"
          ry="10"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="1.4"
        />
        <Ellipse
          cx="58"
          cy="56"
          rx="22"
          ry="7.5"
          fill="none"
          stroke="#93C5FD"
          strokeOpacity="0.65"
          strokeWidth="1.4"
        />

        {/* Incoming light beam from left */}
        <Line
          x1="8"
          y1="46"
          x2="42"
          y2="46"
          stroke="#FFFFFF"
          strokeOpacity="0.78"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Dispersed competency rays to right */}
        <Path d="M 73 43 L 108 28 L 108 35 L 73 46 Z" fill={`url(#${id}_ray1)`} />
        <Path d="M 74 47 L 110 47 L 110 53 L 74 50 Z" fill={`url(#${id}_ray2)`} />
        <Path d="M 72 51 L 106 66 L 104 72 L 71 54 Z" fill={`url(#${id}_ray3)`} />

        {/* 3D translucent crystal prism */}
        <Polygon points="58,15 36,56 58,64" fill={`url(#${id}_prismLeft)`} />
        <Polygon points="58,15 80,56 58,64" fill={`url(#${id}_prismRight)`} />
        <Polygon points="36,56 58,64 80,56 58,74" fill={`url(#${id}_prismBase)`} />

        {/* Crisp glass specular edge highlights */}
        <Line
          x1="58"
          y1="15"
          x2="58"
          y2="64"
          stroke="#FFFFFF"
          strokeOpacity="0.88"
          strokeWidth="1.4"
        />
        <Polygon
          points="58,15 36,56 58,74 80,56"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="1.1"
        />

        {/* Floating telemetry nodes */}
        <Circle cx="24" cy="24" r="2.6" fill="#A7F3D0" />
        <Circle cx="96" cy="22" r="2.2" fill="#FFFFFF" fillOpacity="0.85" />
        <Circle cx="94" cy="76" r="2.4" fill="#93C5FD" />
      </Svg>
    </View>
  );
}

/**
 * Engineering laboratory module: stylized cobalt blueprint tablet,
 * warm amber gear/microchip, and crisp white geometric isometric cube.
 */
export function TrialsArt({
  width = 112,
  height = 96,
  style,
  testID,
}: BrandArtworkProps): React.ReactElement {
  const id = useSvgIdPrefix('trials');

  return (
    <View style={style} testID={testID} pointerEvents="none">
      <Svg width={width} height={height} viewBox="0 0 120 100">
        <Defs>
          <RadialGradient id={`${id}_glow`} cx="52%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#818CF8" stopOpacity="0.48" />
            <Stop offset="60%" stopColor="#3B93F5" stopOpacity="0.16" />
            <Stop offset="100%" stopColor="#1C205C" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id={`${id}_tablet`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#4F6BF0" stopOpacity="0.92" />
            <Stop offset="100%" stopColor="#1E2B7A" stopOpacity="0.95" />
          </LinearGradient>
          <LinearGradient id={`${id}_chip`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FDE68A" />
            <Stop offset="50%" stopColor="#F59E0B" />
            <Stop offset="100%" stopColor="#B45309" />
          </LinearGradient>
          <LinearGradient id={`${id}_cubeTop`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="100%" stopColor="#E0ECFF" />
          </LinearGradient>
          <LinearGradient id={`${id}_cubeLeft`} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#BFDBFE" />
            <Stop offset="100%" stopColor="#60A5FA" />
          </LinearGradient>
          <LinearGradient id={`${id}_cubeRight`} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#93C5FD" />
            <Stop offset="100%" stopColor="#2563EB" />
          </LinearGradient>
        </Defs>

        {/* Ambient backdrop halo */}
        <Circle cx="60" cy="50" r="46" fill={`url(#${id}_glow)`} />

        {/* Stylized cobalt blueprint tablet */}
        <G transform="rotate(-8 62 46)">
          <Rect
            x="24"
            y="14"
            width="74"
            height="58"
            rx="11"
            fill={`url(#${id}_tablet)`}
            stroke="#FFFFFF"
            strokeOpacity="0.42"
            strokeWidth="1.4"
          />
          {/* Blueprint engineering grid */}
          <Line
            x1="34"
            y1="26"
            x2="88"
            y2="26"
            stroke="#FFFFFF"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <Line
            x1="34"
            y1="38"
            x2="88"
            y2="38"
            stroke="#FFFFFF"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <Line
            x1="34"
            y1="50"
            x2="88"
            y2="50"
            stroke="#FFFFFF"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <Line
            x1="48"
            y1="20"
            x2="48"
            y2="64"
            stroke="#FFFFFF"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          <Line
            x1="66"
            y1="20"
            x2="66"
            y2="64"
            stroke="#FFFFFF"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          {/* Schematic blueprint arc & node */}
          <Path
            d="M 38 56 Q 58 24 84 32"
            fill="none"
            stroke="#93C5FD"
            strokeOpacity="0.72"
            strokeWidth="1.6"
          />
          <Circle cx="84" cy="32" r="2.8" fill="#FFFFFF" />
        </G>

        {/* Warm amber 3D microchip module (bottom-left foreground) */}
        <G transform="translate(18 48)">
          {/* Pins */}
          <Line
            x1="10"
            y1="-3"
            x2="10"
            y2="3"
            stroke="#FDE68A"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Line
            x1="18"
            y1="-3"
            x2="18"
            y2="3"
            stroke="#FDE68A"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Line
            x1="26"
            y1="-3"
            x2="26"
            y2="3"
            stroke="#FDE68A"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Line
            x1="10"
            y1="33"
            x2="10"
            y2="39"
            stroke="#FBBF24"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Line
            x1="18"
            y1="33"
            x2="18"
            y2="39"
            stroke="#FBBF24"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Line
            x1="26"
            y1="33"
            x2="26"
            y2="39"
            stroke="#FBBF24"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Line
            x1="-3"
            y1="11"
            x2="3"
            y2="11"
            stroke="#FDE68A"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Line
            x1="-3"
            y1="25"
            x2="3"
            y2="25"
            stroke="#FDE68A"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Line
            x1="33"
            y1="11"
            x2="39"
            y2="11"
            stroke="#FBBF24"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Line
            x1="33"
            y1="25"
            x2="39"
            y2="25"
            stroke="#FBBF24"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Chip body */}
          <Rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="7"
            fill={`url(#${id}_chip)`}
            stroke="#FEF3C7"
            strokeOpacity="0.8"
            strokeWidth="1.2"
          />
          {/* Inner processor core */}
          <Rect x="10" y="10" width="16" height="16" rx="3.5" fill="#78350F" fillOpacity="0.45" />
          <Circle cx="18" cy="18" r="4.2" fill="#FEF3C7" />
        </G>

        {/* Crisp white/ice-blue isometric 3D geometric cube (bottom-right foreground) */}
        <Ellipse cx="88" cy="86" rx="16" ry="4.5" fill="#091336" fillOpacity="0.35" />
        <G transform="translate(88 61)">
          {/* Top bright face */}
          <Polygon points="0,-19 18,-9 0,1 -18,-9" fill={`url(#${id}_cubeTop)`} />
          {/* Left face */}
          <Polygon points="-18,-9 0,1 0,21 -18,11" fill={`url(#${id}_cubeLeft)`} />
          {/* Right shaded face */}
          <Polygon points="18,-9 0,1 0,21 18,11" fill={`url(#${id}_cubeRight)`} />
          {/* Specular edges */}
          <Line
            x1="0"
            y1="1"
            x2="0"
            y2="21"
            stroke="#FFFFFF"
            strokeOpacity="0.65"
            strokeWidth="1"
          />
          <Line
            x1="-18"
            y1="-9"
            x2="0"
            y2="1"
            stroke="#FFFFFF"
            strokeOpacity="0.85"
            strokeWidth="1"
          />
          <Line
            x1="18"
            y1="-9"
            x2="0"
            y2="1"
            stroke="#FFFFFF"
            strokeOpacity="0.85"
            strokeWidth="1"
          />
        </G>

        {/* Accent sparkles */}
        <Circle cx="18" cy="24" r="2.2" fill="#FDE68A" fillOpacity="0.85" />
        <Circle cx="105" cy="22" r="2" fill="#FFFFFF" fillOpacity="0.8" />
      </Svg>
    </View>
  );
}

/**
 * Iconic 3D-shaded geometric navigation compass star on deep cobalt-navy medallion
 * with raspberry pointer needle.
 */
export function NaviAvatarArt({
  size = 44,
  style,
  testID,
}: NaviAvatarArtProps): React.ReactElement {
  const id = useSvgIdPrefix('navi');

  return (
    <View style={[{ width: size, height: size }, style]} testID={testID} pointerEvents="none">
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Defs>
          <LinearGradient id={`${id}_bg`} x1="15%" y1="10%" x2="85%" y2="90%">
            <Stop offset="0%" stopColor="#1D56B8" />
            <Stop offset="55%" stopColor="#102759" />
            <Stop offset="100%" stopColor="#181036" />
          </LinearGradient>
          <LinearGradient id={`${id}_rim`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#93C5FD" stopOpacity="0.85" />
            <Stop offset="50%" stopColor="#3B93F5" stopOpacity="0.35" />
            <Stop offset="100%" stopColor="#F46296" stopOpacity="0.72" />
          </LinearGradient>
          <LinearGradient id={`${id}_needleTop`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FF6B9F" />
            <Stop offset="100%" stopColor="#E72B70" />
          </LinearGradient>
          <LinearGradient id={`${id}_needleTopShade`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#C81E5E" />
            <Stop offset="100%" stopColor="#8E1240" />
          </LinearGradient>
          <LinearGradient id={`${id}_needleBottom`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="100%" stopColor="#BFD9FF" />
          </LinearGradient>
        </Defs>

        {/* Deep cobalt-navy medallion */}
        <Circle
          cx="32"
          cy="32"
          r="30"
          fill={`url(#${id}_bg)`}
          stroke={`url(#${id}_rim)`}
          strokeWidth="2"
        />

        {/* Subtle inner calibration ring */}
        <Circle
          cx="32"
          cy="32"
          r="23"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.16"
          strokeWidth="1"
        />

        {/* Specular top-left arc */}
        <Path
          d="M 14 22 A 22 22 0 0 1 40 12"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.4"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Cardinal micro ticks */}
        <Line
          x1="32"
          y1="8"
          x2="32"
          y2="11.5"
          stroke="#FFFFFF"
          strokeOpacity="0.55"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <Line
          x1="32"
          y1="52.5"
          x2="32"
          y2="56"
          stroke="#FFFFFF"
          strokeOpacity="0.35"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <Line
          x1="8"
          y1="32"
          x2="11.5"
          y2="32"
          stroke="#FFFFFF"
          strokeOpacity="0.35"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <Line
          x1="52.5"
          y1="32"
          x2="56"
          y2="32"
          stroke="#FFFFFF"
          strokeOpacity="0.55"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* 3D-shaded angled navigation compass star */}
        <G transform="rotate(36 32 32)">
          {/* Subtle east/west star points */}
          <Polygon points="32,27 46,32 32,37 18,32" fill="#60B5FF" fillOpacity="0.38" />
          {/* Raspberry north pointer needle (two 3D facets) */}
          <Polygon points="32,12 26.5,32 32,32" fill={`url(#${id}_needleTop)`} />
          <Polygon points="32,12 37.5,32 32,32" fill={`url(#${id}_needleTopShade)`} />
          {/* Crisp white south pointer needle */}
          <Polygon points="32,52 26.5,32 32,32" fill="#93C5FD" />
          <Polygon points="32,52 37.5,32 32,32" fill={`url(#${id}_needleBottom)`} />
        </G>

        {/* Polished center hub */}
        <Circle cx="32" cy="32" r="4.5" fill="#FFFFFF" />
        <Circle cx="32" cy="32" r="2" fill="#005AAA" />
      </Svg>
    </View>
  );
}
