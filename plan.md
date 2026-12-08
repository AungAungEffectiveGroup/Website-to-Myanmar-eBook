# MM Extract — Implementation & Design Plan

## Product scope

MM Extract is a portrait-first mobile app inspired by the supplied reference image. It guides a user through Source → Review → Export to extract documentation from a URL, handle the reported link extraction failure, review the result in three output modes, and export the prepared content.

## Implementation approach

- Use the existing Expo Router + React Native + TypeScript + NativeWind starter.
- Replace the starter home screen with one scrollable, single-handed workflow screen and hide the unused tab bar.
- Validate the URL before requesting it: require `http://` or `https://`, reject malformed input, and provide Burmese inline guidance.
- Fetch the URL with an `AbortController` timeout. Inspect `Content-Type` and the response body before parsing so an HTML page returned to a JSON-oriented extractor produces a useful Burmese explanation instead of `JSON Parse error: Unexpected character: <`.
- Extract a readable title/headings/body using a lightweight, dependency-free HTML cleanup routine that works in Expo Web and native JavaScript. JSON responses are converted to readable key/value text rather than blindly assumed to be one shape.
- Present actionable error states with the status code, content type, and retry CTA. Keep a local fallback sample so the UI remains demonstrable when a network response is blocked.
- Review results use three tabs: related pages, Myanmar translation, and PowerPoint-ready. Export is represented by a controlled completion state/toast so the flow is testable on both native and web without relying on a no-op web Alert.

## Design system

### Design Movement

Reference-led editorial utility: a near-black documentation workbench with electric blue progress cues, warm paper-yellow highlights, and soft white cards.

### Core Principles

1. Make the error legible before making it decorative.
2. Use a strong vertical reading rhythm for one-handed portrait use.
3. Pair dense documentation content with generous, tactile controls.
4. Keep every state recoverable: edit URL, retry, or continue with a sample.

### Color Philosophy

The near-black canvas creates focus and makes documentation content feel like a serious workbench. Cobalt blue signals progress and primary action, while paper yellow marks source material and export readiness. Muted lilac-gray supports Burmese text without competing with the task.

### Layout Paradigm

A vertical “document rail” rather than a grid: the stepper anchors the top, the source card is the main workspace, the error/result state hangs directly beneath it, and the output tabs finish the route to export.

### Signature Elements

- A three-node numbered stepper with a blue active node and connecting lines.
- A rotated paper-yellow “READ / MM / မြန်မာ” source badge.
- Soft white cards with large radii and a warm error card using a rounded red icon tile.

### Interaction Philosophy

Controls should feel like editorial tools: clear labels, explicit statuses, and no hidden recovery path. Extract changes the stepper to Review, tab changes update the content panel, Retry reuses the URL, and Export produces a visible completion state.

### Animation

Use only short opacity/scale feedback already provided by pressed states. Do not animate the whole screen; preserve reading stability while loading. Loading replaces the CTA label with a spinner-like glyph and disables duplicate taps.

### Typography System

Use the system sans stack for reliable Burmese rendering. Uppercase micro-labels use letter spacing and small sizes; section titles use bold 25–30px text; body copy uses 15–17px with relaxed line height. Keep the bilingual labels short and pair Burmese explanatory copy with concise English technical details.

### Brand Essence

A calm bilingual extraction desk for turning messy documentation links into presentation-ready material. Personality: precise, reassuring, editorial.

### Brand Voice

Headlines are direct and confident. CTAs are specific and action-led.

- “Documentation link ကို ထည့်ပြီး စတင်ပါ”
- “HTML response ဖြစ်နေတာကို အရင်စစ်ပြီး ပြန်ကြိုးစားမယ်”

### Wordmark & Logo

Use a compact MM monogram inside a deep navy rounded square, paired with a small two-line wordmark: MM EXTRACT / DOCUMENTATION → DECK.

### Signature Brand Color

Cobalt `#2F66E8` is the ownable action color: bright enough to guide the eye against black, but restrained enough to preserve a documentation-tool tone.

## Project structure

- `app/(tabs)/index.tsx`: complete source/review/export UI, URL extraction routine, error and result states.
- `app/(tabs)/_layout.tsx`: single-screen tab shell with the starter tab bar hidden.
- `app/_layout.tsx`: existing providers, safe area, and runtime integration retained.
- `plan.md`: this product and design plan.
- `TODO.md`: outcome-based implementation record.

## Runtime and delivery

The existing managed Mobile runtime remains on Expo/Metro port 8081 with the API listener on 3000. The app does not require a new secret or external API key. Validate with TypeScript diagnostics, `pnpm check`, the managed Metro preview, and a mobile-sized screenshot.
