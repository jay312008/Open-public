import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Polygon, Stop, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { RankTier } from '@/data/rankSystem';

interface RankBadgeEmblemProps {
  rank: RankTier;
  size?: number;
  locked?: boolean;
  showLevelNumber?: boolean;
}

/**
 * Custom crisp vector emblem logo for every one of the 30 LearnyMol Ranks.
 * Distinct silhouette per League (Circle -> Shield -> Hexagon -> Diamond -> Crest -> Crowned Emblem).
 */
export function RankBadgeEmblem({
  rank,
  size = 48,
  locked = false,
  showLevelNumber = true,
}: RankBadgeEmblemProps) {
  const gradId = `rg-${rank.level}-${size}`;
  const c1 = locked ? '#94A3B8' : rank.primaryColor;
  const c2 = locked ? '#64748B' : rank.accentColor;
  const ring = locked ? '#CBD5E1' : rank.secondaryColor;
  const iconSize = Math.round(size * 0.38);

  const renderShape = () => {
    switch (rank.shape) {
      case 'circle':
        return (
          <>
            <Circle cx="50" cy="50" r="44" fill={`url(#${gradId})`} stroke={ring} strokeWidth="5" />
            <Circle cx="50" cy="50" r="35" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
          </>
        );
      case 'shield':
        return (
          <Path
            d="M50 6 L88 20 V50 C88 73 71 88 50 95 C29 88 12 73 12 50 V20 Z"
            fill={`url(#${gradId})`}
            stroke={ring}
            strokeWidth="5"
            strokeLinejoin="round"
          />
        );
      case 'hexagon':
        return (
          <Polygon
            points="50,6 88,28 88,72 50,94 12,72 12,28"
            fill={`url(#${gradId})`}
            stroke={ring}
            strokeWidth="5"
            strokeLinejoin="round"
          />
        );
      case 'diamond':
        return (
          <>
            <Polygon
              points="50,4 94,50 50,96 6,50"
              fill={`url(#${gradId})`}
              stroke={ring}
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <Polygon
              points="50,15 83,50 50,85 17,50"
              fill="none"
              stroke="rgba(255,255,255,0.35)"
              strokeWidth="2"
            />
          </>
        );
      case 'crest':
        return (
          <>
            <Path
              d="M50 5 L86 16 L92 48 L76 82 L50 96 L24 82 L8 48 L14 16 Z"
              fill={`url(#${gradId})`}
              stroke={ring}
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <Circle cx="50" cy="50" r="30" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
          </>
        );
      case 'crown':
        return (
          <>
            {/* Top Crown Spikes */}
            <Polygon
              points="22,26 30,8 42,20 50,4 58,20 70,8 78,26"
              fill={locked ? '#94A3B8' : '#FACC15'}
              stroke={locked ? '#64748B' : '#B45309'}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <Path
              d="M50 20 L88 30 V56 C88 78 70 90 50 96 C30 90 12 78 12 56 V30 Z"
              fill={`url(#${gradId})`}
              stroke={ring}
              strokeWidth="5"
              strokeLinejoin="round"
            />
          </>
        );
    }
  };

  const ionIconName: keyof typeof Ionicons.glyphMap =
    rank.icon === 'crown' ? 'trophy' : (rank.icon as keyof typeof Ionicons.glyphMap);

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: locked ? 0.65 : 1,
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={c1} />
            <Stop offset="100%" stopColor={c2} />
          </LinearGradient>
        </Defs>
        {renderShape()}
        {showLevelNumber && (
          <>
            <Circle cx="78" cy="80" r="15" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2.5" />
            <SvgText
              x="78"
              y="85"
              fontSize="13"
              fontWeight="900"
              fill="#FFFFFF"
              textAnchor="middle"
            >
              {rank.level}
            </SvgText>
          </>
        )}
      </Svg>
      <Ionicons
        name={locked ? 'lock-closed' : ionIconName}
        size={iconSize}
        color="#FFFFFF"
        style={{ marginTop: rank.shape === 'crown' ? Math.round(size * 0.1) : 0 }}
      />
    </View>
  );
}
