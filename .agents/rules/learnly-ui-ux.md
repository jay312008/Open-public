---
trigger: always_on
---
# Learnly UI/UX & Engineering Rules

1. **Design Tokens First (Astryx Pattern):**
   - Always import colors, spacing, radii, typography, and elevation from `src/theme/tokens.ts` (`useTheme().colors`, `SPACING`, `RADII`, `TYPOGRAPHY`, `ELEVATION`) or use primitives from `src/components/ui/DesignPrimitives.tsx` (`SurfaceCard`, `ActionButton`, `StatusBadge`, `SectionHeader`).
   - Do not scatter hardcoded `#hex` colors in screens or components.
   - Maintain the warm-ivory (`#FFF9F5`), refined coral (`#F07867` / `#E96355`), and sage (`#579A70` / `#E5F1E6`) visual identity in Light Mode and obsidian (`#13161A` / `#1C2128`) in Dark Mode.
2. **Zero Emojis:**
   - Never use raw Unicode emojis in UI components, buttons, headers, or labels. Always use `<Ionicons>` or curated app artwork.
3. **Live AI Teacher Architecture:**
   - Default live voice conversation uses **Inworld Realtime WebRTC** (`src/services/voice/InworldRealtimeClient.ts` + `api/ai.ts` routes `inworld/ice-servers`, `inworld/realtime-call`, `inworld/realtime-hangup`).
   - All API keys (`INWORLD`, `atlascloud`, `QWENCLOUD_API_KEY`, `NVIDIA_API_KEY`) must stay strictly server-side in Vercel.
   - Keep `useKeepScreenAwake(true)` active in Live Teacher so the screen never sleeps on Web or Mobile during a lesson.
4. **Responsive Mobile-First Layout:**
   - Support narrow Android viewports (~360px), respect `SafeAreaView` insets, and avoid heavy gradients or oversized decorative elements.
