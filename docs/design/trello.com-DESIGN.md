---
version: alpha
name: Trello
description: |
  Trello's design system embodies a modern, productivity-focused aesthetic with
  a sharp, clean visual language built on bold primary blues and crisp neutrals.
  The atmosphere is energetic yet professional—designed to minimize cognitive
  friction and keep teams focused on tasks. The design philosophy prioritizes
  clarity over decoration, using generous whitespace, purposeful color blocking,
  and minimal shadows to create distinct depth without visual noise. The brand's
  signature electric blue (#0065FF) commands attention in call-to-action
  surfaces and navigation, while a carefully calibrated neutral scale provides a
  calm, organized backdrop. Decorative accent colors and SVG gradients add
  personality to hero sections without overwhelming the functional core.
source:
  url: "https://trello.com/"
  pagesAnalyzed: 6
  extractedAt: 2026-12-03
  tokensMeasured: true
colors:
  primary: "#0065FF"
  link: "#669DF1"
  canvas: "#FFFFFF"
  surface-alt: "#172B4D"
  on-primary: "#000000"
  ink: "#000000"
  body: "#A9ABAF"
  muted: "#CECFD2"
  hairline: "#E3E4F2"
  accent-1: "#091E42"
  accent-2: "#505F79"
  accent-3: "#DEEBFF"
  accent-4: "#4688EC"
  neutral-1: "#EAE6FF"
  neutral-2: "#1F1F21"
typography:
  display-lg:
    fontFamily: "Charlie Text"
    fontSize: 48px
    fontWeight: 400
    lineHeight: 1
    letterSpacing: 0px
  display-lg-strong:
    fontFamily: "Charlie Display"
    fontSize: 48px
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: 0px
  heading-lg:
    fontFamily: "Charlie Display"
    fontSize: 36px
    fontWeight: 500
    lineHeight: 1.33
    letterSpacing: 0px
  heading-lg-strong:
    fontFamily: "Charlie Display"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 1.33
    letterSpacing: 0px
  heading-md:
    fontFamily: "Charlie Display"
    fontSize: 24px
    fontWeight: 500
    lineHeight: 1.33
    letterSpacing: 0px
  heading-sm:
    fontFamily: "Charlie Display"
    fontSize: 20px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 0px
  heading-xs:
    fontFamily: "Charlie Display"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 0px
  heading-xs-uppercase:
    fontFamily: "Charlie Display"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: 0px
    textTransform: uppercase
  quote:
    fontFamily: "Charlie Text"
    fontSize: 24px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0px
  body-xl:
    fontFamily: "Charlie Text"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0px
  body-lg:
    fontFamily: "Charlie Text"
    fontSize: 19.2px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0px
  body-md:
    fontFamily: "Charlie Text"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0px
  body-md-strong:
    fontFamily: "Charlie Text"
    fontSize: 16px
    fontWeight: 500
    letterSpacing: 0px
    textTransform: uppercase
  body-md-2:
    fontFamily: "Charlie Text"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: 0px
  body-sm:
    fontFamily: "Charlie Text"
    fontSize: 12px
    fontWeight: 500
    letterSpacing: 0px
    textTransform: uppercase
  nav:
    fontFamily: "Charlie Text"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0px
  button-md:
    fontFamily: "Charlie Text"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: 0px
  button-md-strong:
    fontFamily: "Charlie Display"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0px
    textTransform: uppercase
  button-sm:
    fontFamily: "Atlassian Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.43
    letterSpacing: 0px
  label-xl:
    fontFamily: "Charlie Text"
    fontSize: 24px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0px
  label-lg:
    fontFamily: "Atlassian Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.46
    letterSpacing: 0px
  caption-xs:
    fontFamily: "Charlie Text"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.33
    letterSpacing: 0px
  caption-xs-atlassian-sans:
    fontFamily: "Atlassian Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.67
    letterSpacing: 0px
rounded:
  none: 0px
  xs: 4px
  sm: 6px
  full: 9999px
spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 20px
  xl: 24px
  xxl: 32px
  xxxl: 40px
  section: 48px
  band: 52px
borderWidths:
  thin: 1px
  medium: 2px
shadows:
  sm: "rgba(9, 30, 66, 0.15) 0px 8px 16px 0px"
  md: "rgba(189, 189, 189, 0.12) 0px 0px 0px 1px, rgba(1, 4, 4, 0.36) 0px 8px 12px 0px, rgba(1, 4, 4, 0.5) 0px 0px 1px 1px"
elevationStrategy: layered-micro
themes:
  derived: dark   # the other theme is the site's measured palette
  light:
    bg: "#FFFFFF"
    surface: "#172B4D"
    surfaceRaised: "#16294A"
    text: "#000000"
    textMuted: "#A9ABAF"
    border: "#E3E4F2"
    accent: "#0065FF"
    accentFg: "#FFFFFF"
    focusRing: "#0065FF"
    elevation: shadow
  dark:
    bg: "#080D16"
    surface: "#171C24"
    surfaceRaised: "#232830"
    text: "#F5F9FF"
    textMuted: "#9B9FA6"
    border: "#30343B"
    accent: "#297EFF"
    accentFg: "#000000"
    focusRing: "#0065FF"
    elevation: "border+surface"
  contrastFailures:
    - "light: muted on bg = 2.3:1 (needs 4.5:1)"
    - "light: text on surface = 1.49:1 (needs 4.5:1)"
gradients:
  - context: section
    kind: linear
    value: "url(\"https://d2k1ftgv7pobq7.cloudfront.net/images/backgrounds/gradients/peach.svg\")"
  - context: section
    kind: linear
    value: "url(\"https://d2k1ftgv7pobq7.cloudfront.net/images/backgrounds/gradients/alien.svg\")"
components:
  button-primary:
    typography: "{typography.body-md}"
    textColor: "{colors.canvas}"
    border: "1px solid {colors.primary}"
    height: 49.9844px
    padding: "11.2px 16px 12.8px 16px"
    rounded: 4.8px
    backgroundColor: "{colors.primary}"
  button-primary-lg:
    typography: "{typography.body-lg}"
    textColor: "{colors.canvas}"
    height: 60px
    padding: "8px 24px 8px 24px"
    backgroundColor: "{colors.primary}"
  button-secondary:
    typography: "{typography.body-md}"
    textColor: "{colors.canvas}"
    border: "1px solid {colors.surface-alt}"
    height: 18px
    padding: "8px 20px 8px 20px"
    rounded: 4.8px
    backgroundColor: "{colors.surface-alt}"
  button-outline:
    typography: "{typography.body-md}"
    textColor: "rgb(0, 82, 204)"
    border: "1px solid {colors.primary}"
    height: 49.9844px
    padding: "11.2px 16px 12.8px 16px"
    rounded: 4.8px
    backgroundColor: "{colors.canvas}"
  button-text:
    typography: "{typography.body-md}"
    textColor: "{colors.surface-alt}"
    height: 60px
    padding: "20px 16px 16px 16px"
  button-icon:
    typography: "{typography.body-xl}"
    textColor: "{colors.ink}"
    height: 30px
  footer:
    typography: "{typography.body-xl}"
    textColor: "{colors.canvas}"
    backgroundColor: "{colors.surface-alt}"
  link:
    typography: "{typography.body-xl}"
    textColor: "rgb(0, 82, 204)"
  link-2:
    typography: "{typography.body-xl}"
    textColor: "{colors.canvas}"
    padding: "16px 16px 16px 16px"
states:
  other-focus:
    target: other
    state: focus
    outlineColor: currentcolor
  other-hover:
    target: other
    state: hover
    transform: "translateY(-5px)"
  other-active:
    target: other
    state: active
    backgroundColor: "rgba(0, 0, 0, 0)"
  other-focus-visible:
    target: other
    state: focus-visible
    outlineWidth: 1px
  link-hover:
    target: link
    state: hover
    textColor: "rgb(7, 71, 166)"
  link-active:
    target: link
    state: active
    textColor: "{colors.surface-alt}"
    borderColor: "{colors.neutral-1}"
    backgroundColor: "{colors.neutral-1}"
  link-focus:
    target: link
    state: focus
    boxShadow: "rgba(153, 141, 217, 0.5) 0px 0px 0px 0.2rem"
  button-hover:
    target: button
    state: hover
    textDecoration: none
  button-active:
    target: button
    state: active
    borderColor: "rgb(0, 82, 204)"
    backgroundColor: "rgb(0, 82, 204)"
  button-focus:
    target: button
    state: focus
    boxShadow: "rgba(122, 134, 154, 0.5) 0px 0px 0px 0.2rem"
  input-disabled:
    target: input
    state: disabled
    boxShadow: none
breakpoints:
  - width: 375
    containerWidth: 343
    gridColumns: 1
    navLinksVisible: 2
    menuToggleVisible: false
    headingPx: 32
    bodyPx: 20
    sectionPaddingX: 16
  - width: 768
    containerWidth: 736
    gridColumns: 1
    navLinksVisible: 2
    menuToggleVisible: false
    headingPx: 44
    bodyPx: 20
    sectionPaddingX: 16
  - width: 1024
    containerWidth: 1024
    gridColumns: 4
    navLinksVisible: 2
    menuToggleVisible: true
    headingPx: 48
    bodyPx: 20
    sectionPaddingX: 16
  - width: 1280
    containerWidth: 1140
    gridColumns: 4
    navLinksVisible: 2
    menuToggleVisible: true
    headingPx: 48
    bodyPx: 20
    sectionPaddingX: 16
  - width: 1440
    containerWidth: 1140
    gridColumns: 4
    navLinksVisible: 2
    menuToggleVisible: true
    headingPx: 48
    bodyPx: 20
    sectionPaddingX: 16
coverage:
  statesFound: 140
  gradientsFound: 2
  rolesUnassigned: 6
  archetypesUnnamed: 0
  archetypesDetected: 0
  responsiveMeasured: true
  stylesheetsBlocked: true
  semanticRampDeclared: false
---

# Design System Inspired by Trello

> Historical reference. Use [GoBox Home Core](HOME_CORE.md) for current product design.

## 1. Visual Theme & Atmosphere

Trello's design system embodies a modern, productivity-focused aesthetic with a sharp, clean visual language built on bold primary blues and crisp neutrals. The atmosphere is energetic yet professional—designed to minimize cognitive friction and keep teams focused on tasks. The design philosophy prioritizes clarity over decoration, using generous whitespace, purposeful color blocking, and minimal shadows to create distinct depth without visual noise. The brand's signature electric blue (`{colors.primary}` — `#0065FF`) commands attention in call-to-action surfaces and navigation, while a carefully calibrated neutral scale provides a calm, organized backdrop. Decorative accent colors and SVG gradients add personality to hero sections without overwhelming the functional core.

**Key Characteristics**
- Bold, accessible primary blue (`#0065FF`) as the dominant interaction color
- Minimal shadow depth with sparingly-applied layered-micro elevation
- Sharp corner radius treatment (4–6px) on interactive elements; square cards and containers
- Generous whitespace with consistent spacing units (base 4px grid)
- Multi-weight typography family (Charlie Text, Charlie Display) for clear visual hierarchy
- Clean neutral ramp from pure white canvas through mid-tone grays to dark navy blues
- No semantic status colors declared; the system relies on structural and functional cues
- Decorative SVG gradients used only in hero and illustration sections, never on functional components

## 2. Color Palette & Roles

### Primary
- **Primary** (`{colors.primary}` — `#0065FF`): Brand accent, primary CTA fill, active states, links, brand mark. The defining interactive color across the system.

### Interactive & Links
- **Link** (`{colors.link}` — `#669DF1`): Secondary link color; lighter variant used in specific link contexts.

### Neutral Scale
- **Canvas** (`{colors.canvas}` — `#FFFFFF`): Default page background and primary surface for all content areas.
- **On Primary** (`{colors.on-primary}` — `#000000`): Primary heading and label text; text rendered on brand-colored surfaces.
- **Body** (`{colors.body}` — `#A9ABAF`): Body copy and secondary text; mid-tone gray for readability on white.
- **Muted** (`{colors.muted}` — `#CECFD2`): Captions, tertiary text, and de-emphasized content.
- **Hairline** (`{colors.hairline}` — `#E3E4F2`): 1px borders, dividers, and subtle separation lines.

### Surface & Bands
- **Surface Alt** (`{colors.surface-alt}` — `#172B4D`): Alternating section background, footer, and hero bands; deep navy blue for high-contrast light-on-dark text.

### Decorative Accents
- **Accent 1** (`{colors.accent-1}` — `#091E42`): Decorative use; no functional role assigned.
- **Accent 2** (`{colors.accent-2}` — `#505F79`): Decorative use; no functional role assigned.
- **Accent 3** (`{colors.accent-3}` — `#DEEBFF`): Decorative use; no functional role assigned.
- **Accent 4** (`{colors.accent-4}` — `#4688EC`): Decorative use; no functional role assigned.
- **Neutral 1** (`{colors.neutral-1}` — `#EAE6FF`): Decorative use; no functional role assigned.
- **Neutral 2** (`{colors.neutral-2}` — `#1F1F21`): Decorative use; no functional role assigned.

## 3. Typography Rules

### Font Family

**Primary Font: Charlie Text**
- Light fallback stack: `Charlie Text, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`

**Heading Font: Charlie Display**
- Accent fallback stack: `Charlie Display, Georgia, serif`

**Form Font: Atlassian Sans**
- Utility fallback stack: `Atlassian Sans, "Helvetica Neue", Arial, sans-serif`

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|---|---|---|---|---|---|---|
| Display XL | Charlie Text | 48px | 400 | 1 | 0px | Hero/page title, light weight |
| Display Large (Strong) | Charlie Display | 48px | 500 | 1.25 | 0px | Display-class heading |
| Heading Large | Charlie Display | 36px | 500 | 1.33 | 0px | Section headers |
| Heading Large (Strong) | Charlie Display | 36px | 700 | 1.33 | 0px | Emphasized section headers |
| Heading Medium | Charlie Display | 24px | 500 | 1.33 | 0px | Subsection headers, card titles |
| Heading Small | Charlie Display | 20px | 500 | 1.2 | 0px | Small headers |
| Heading XS | Charlie Display | 16px | 500 | 1.2 | 0px | Minimal headers |
| Heading XS (Uppercase) | Charlie Display | 16px | 500 | 1.25 | 0px | text-transform: uppercase |
| Quote | Charlie Text | 24px | 400 | 1.5 | 0px | Testimonial or emphasis blocks |
| Body XL | Charlie Text | 20px | 400 | 1.5 | 0px | Large body text, links |
| Body Large | Charlie Text | 19.2px | 400 | 1.5 | 0px | Elevated body copy |
| Body Medium | Charlie Text | 16px | 400 | 1.5 | 0px | Standard paragraph text, links |
| Body Medium (Strong) | Charlie Text | 16px | 500 | — | 0px | text-transform: uppercase; emphasis |
| Body Medium (Bold) | Charlie Text | 16px | 700 | 1.5 | 0px | Bold emphasis in body |
| Button Medium | Charlie Display | 16px | 500 | 1.25 | 0px | Standard button label |
| Button Medium (Strong) | Charlie Display | 16px | 700 | 1.25 | 0px | text-transform: uppercase |
| Button Small | Atlassian Sans | 14px | 500 | 1.43 | 0px | Compact button variant |
| Body Small | Charlie Text | 12px | 500 | — | 0px | text-transform: uppercase; small label |
| Navigation | Charlie Text | 12px | 400 | 1.5 | 0px | Navigation link text |
| Caption XS | Charlie Text | 12px | 400 | 1.33 | 0px | Captions, metadata |
| Caption XS (Atlassian Sans) | Atlassian Sans | 12px | 400 | 1.67 | 0px | Form caption, utility text |
| Input Label Large | Atlassian Sans | 13px | 400 | 1.46 | 0px | Form label text |
| Input Label XL | Charlie Display | 24px | 500 | 1.5 | 0px | Large form field label |

### Principles

- **Multi-weight clarity**: System uses three weights (400, 500, 700) across two heading families to establish crisp hierarchy without requiring size changes alone.
- **Line height consistency**: Body copy and headings maintain generous leading (1.5 and 1.33 respectively) for scannability; display text uses tight leading (1.0–1.25) to anchor large scale.
- **Uppercase for emphasis**: Smaller text roles (button, label, navigation) use uppercase `text-transform` to signal actionability and visual weight.
- **No negative tracking**: Letter spacing is uniformly 0px; the system does not use condensing letter-spacing to create urgency or density.
- **Font family stratification**: Charlie Display reserves to headings and buttons; Charlie Text dominates body and UI; Atlassian Sans used only for form utility text, maintaining visual separation.

## 4. Component Stylings

### Buttons

**Primary Button**
- Background: `{colors.primary}` (`#0065FF`)
- Text: `{colors.canvas}` (`#FFFFFF`)
- Border: `1px solid {colors.primary}` (`#0065FF`)
- Padding: `11.2px 16px 12.8px 16px`
- Border Radius: `{rounded.sm}` (`6px`)
- Height: `49.9844px`
- Width: `165px`
- Font: `{typography.body-md}` (`16px`, weight 400, line-height 24px)
- Font Family: Charlie Text
- Box Shadow: none
- Hover State: `backgroundColor: rgb(7, 71, 166)`; `borderColor: rgb(7, 71, 166)`
- Active State: `backgroundColor: rgb(0, 82, 204)`; `borderColor: rgb(0, 82, 204)`
- Focus State: `boxShadow: rgba(122, 134, 154, 0.5) 0px 0px 0px 0.2rem`

**Primary Button Large**
- Background: `{colors.primary}` (`#0065FF`)
- Text: `{colors.canvas}` (`#FFFFFF`)
- Border: `0px none`
- Padding: `8px 24px 8px 24px`
- Border Radius: `{rounded.none}` (`0px`)
- Height: `60px`
- Width: `209px`
- Font: `{typography.body-lg}` (`19.2px`, weight 400, line-height 28.8px)
- Font Family: Charlie Text
- Box Shadow: none

**Secondary Button**
- Background: `rgb(23, 43, 77)`
- Text: `{colors.canvas}` (`#FFFFFF`)
- Border: `1px solid rgb(23, 43, 77)`
- Padding: `8px 20px 8px 20px`
- Border Radius: `{rounded.sm}` (`6px`)
- Height: `18px`
- Width: `42px`
- Font: `{typography.body-md}` (`16px`, weight 400, line-height 24px)
- Font Family: Charlie Text
- Box Shadow: none

**Outline Button**
- Background: `{colors.canvas}` (`#FFFFFF`)
- Text: `rgb(0, 82, 204)`
- Border: `1px solid {colors.primary}` (`#0065FF`)
- Padding: `11.2px 16px 12.8px 16px`
- Border Radius: `{rounded.sm}` (`6px`)
- Height: `49.9844px`
- Width: `227px`
- Font: `{typography.body-md}` (`16px`, weight 400, line-height 24px)
- Font Family: Charlie Text
- Box Shadow: none
- Hover State: `backgroundColor: rgb(7, 71, 166)`; `borderColor: rgb(7, 71, 166)`; `color: rgb(255, 255, 255)`
- Active State: `backgroundColor: rgb(0, 82, 204)`; `borderColor: rgb(0, 82, 204)`; `color: rgb(255, 255, 255)`

**Text Button**
- Background: `rgba(0, 0, 0, 0)`
- Text: `rgb(23, 43, 77)`
- Border: `0px none`
- Padding: `20px 16px 16px 16px`
- Border Radius: `{rounded.none}` (`0px`)
- Height: `60px`
- Width: `122px`
- Font: `{typography.body-md}` (`16px`, weight 400, line-height 24px)
- Font Family: Charlie Text
- Box Shadow: none

**Icon Button**
- Background: `rgba(0, 0, 0, 0)`
- Text: `{colors.on-primary}` (`#000000`)
- Border: `0px none`
- Padding: `0px 0px 0px 0px`
- Border Radius: `{rounded.none}` (`0px`)
- Height: `30px`
- Width: `30px`
- Font: `20px`, weight 400, line-height 30px
- Font Family: Charlie Text
- Box Shadow: none
- Hover State: `transform: scale(1.2)`

### Links

**Default Link**
- Background: `rgba(0, 0, 0, 0)`
- Text: `rgb(0, 82, 204)`
- Border: `0px none`
- Padding: `0px 0px 0px 0px`
- Font: `{typography.body-xl}` (`20px`, weight 400, line-height 30px)
- Font Family: Charlie Text
- Box Shadow: none
- Hover State: `color: rgb(7, 71, 166)`; `textDecoration: underline`
- Active State: `color: rgb(23, 43, 77)`
- Focus State: `boxShadow: rgba(122, 134, 154, 0.5) 0px 0px 0px 0.2rem`

**Link (Light Background)**
- Background: `rgba(0, 0, 0, 0)`
- Text: `{colors.canvas}` (`#FFFFFF`)
- Border: `0px none`
- Padding: `16px 16px 16px 16px`
- Font: `{typography.body-xl}` (`20px`, weight 400, line-height 30px)
- Font Family: Charlie Text
- Height: `97.5938px`
- Width: `229.484px`
- Hover State: `color: rgb(255, 255, 255)`
- Focus State: `outline: rgb(255, 255, 255) solid 2px`

### Input Fields & Forms

**Text Input (Base)**
- Background: `{colors.canvas}` (`#FFFFFF`)
- Border: `1px solid` (inset focus ring applied via box-shadow)
- Font: `{typography.body-md}` (`16px`, weight 400, line-height 24px)
- Font Family: Charlie Text
- Hover State: `boxShadow: inset 0 0 0 1px var(--ds-border-input, #091e4224)`; `backgroundColor: #f7f8f9`
- Focus State: `boxShadow: inset 0 0 0 2px var(--ds-border-focused, #388bff)`; `backgroundColor: {colors.canvas}`
- Disabled State: `color: var(--ds-text-disabled, #091e424f)`; `boxShadow: none`; `backgroundColor: var(--ds-background-disabled, #091e4208)`
- Error Hover State: `boxShadow: inset 0 0 0 1px var(--ds-border-danger, #e34935)`

**Input Label**
- Font: `{typography.label-lg}` or `{typography.label-xl}` depending on input size
- Font Family: Atlassian Sans (13px) or Charlie Display (24px)
- Font Weight: 400 or 500
- Color: `{colors.on-primary}` (`#000000`)

### Cards & Containers

**Pricing Card**
- Background: `{colors.canvas}` (`#FFFFFF`)
- Border: `1px solid {colors.hairline}` (`#E3E4F2`)
- Border Radius: `{rounded.sm}` (`6px`)
- Padding: `{spacing.xl}` to `{spacing.section}` (24px–48px)
- Box Shadow: `rgba(189, 189, 189, 0.12) 0px 0px 0px 1px` (subtle hairline overlay)
- Hover State: `transform: translateY(-5px)`

**Hero Section**
- Background: `{colors.surface-alt}` (`#172B4D`)
- Padding: `{spacing.section}` horizontal (`48px`), `{spacing.xxxl}` vertical (`40px`)
- Text Color: `{colors.canvas}` (`#FFFFFF`)
- Decorative Gradient: SVG background image (alien or peach gradient)

### Navigation

**Navigation Bar**
- Background: `{colors.canvas}` (`#FFFFFF`)
- Border Bottom: `1px solid {colors.hairline}` (`#E3E4F2`)
- Height: `56px` (implicit from button sizing and standard nav height)
- Padding: `{spacing.md}` horizontal (`16px`)
- Box Shadow: `rgba(189, 189, 189, 0.12) 0px 0px 0px 1px, rgba(1, 4, 4, 0.36) 0px 8px 12px 0px, rgba(1, 4, 4, 0.5) 0px 0px 1px 1px`

**Navigation Link**
- Font: `{typography.nav}` (`12px`, weight 400, line-height 1.5)
- Font Family: Charlie Text
- Color: `{colors.on-primary}` (`#000000`)
- Text Transform: none
- Hover State: `color: {colors.primary}` (`#0065FF`); `textDecoration: none`
- Active State: `color: {colors.primary}`; `backgroundColor: {colors.accent-3}` (`#DEEBFF`)

### Footer

**Default Footer**
- Background: `rgb(23, 43, 77)` (matches `{colors.surface-alt}`)
- Text: `{colors.canvas}` (`#FFFFFF`)
- Border: `0px none`
- Font: `{typography.body-xl}` (`20px`, weight 400, line-height 30px)
- Font Family: Charlie Text
- Height: `229.047px`
- Width: `1440px` (full viewport)
- Padding: `0px 0px 0px 0px`
- Box Shadow: none

## 5. Layout Principles

### Spacing System

The spacing scale is built on a **4px base unit**, with predictable, composable increments:

- **`{spacing.xxs}`** = `4px` — Micro gaps (icon spacing, inline element separation)
- **`{spacing.xs}`** = `8px` — Tight spacing (button internal padding margins)
- **`{spacing.sm}`** = `12px` — Small gaps (form field spacing, tight sections)
- **`{spacing.md}`** = `16px` — Base unit; standard padding, margins, gutters
- **`{spacing.lg}`** = `20px` — Breathing room (card padding, section spacing)
- **`{spacing.xl}`** = `24px` — Generous padding (containers, card internals)
- **`{spacing.xxl}`** = `32px` — Large sections (column gaps, stacked content blocks)
- **`{spacing.xxxl}`** = `40px` — Vertical breathing (between major content areas)
- **`{spacing.section}`** = `48px` — Section boundary (between full-width sections)
- **`{spacing.band}`** = `52px` — Hero band padding (large visual separators)

### Grid & Container

- **Max Width**: `1140px` (content max-width at breakpoints ≥1024px)
- **Column Strategy**: Responsive; 1 column mobile (375–768px), 4 columns at desktop (1024px and up)
- **Horizontal Gutters**: `{spacing.md}` (`16px`) padding on all section edges (mobile and desktop)
- **Section Pattern**: Full-width sections (hero, footer, alternating bands) alternate with constrained content regions (`1140px` max). Sections with `{colors.surface-alt}` background extend edge-to-edge.

### Whitespace Philosophy

The system prioritizes **clarity through separation**. Whitespace is not minimized; it is strategically deployed to cluster related content and isolate focal points. Card-based layouts use generous padding (`{spacing.xl}` minimum) and rely on subtle borders (`{colors.hairline}`) rather than deep shadows for containment. Between-section whitespace is consistent (`{spacing.section}`) and enforced via section padding, not margin stacking, to prevent collapsing.

### Border Radius Scale

- **`{rounded.none}`** = `0px` — Buttons (primary-lg, text), images, full-width containers
- **`{rounded.xs}`** = `4px` — Micro elements, decorative accent shapes
- **`{rounded.sm}`** = `6px` — Buttons (primary, secondary, outline), cards, input fields, small UI elements
- **`{rounded.full}`** = `9999px` — Pill-shaped UI elements (badges, toggles, if present; not measured on this site)

### Border Widths

- **Thin** (`1px`): Buttons (all variants), card borders, input focus states (default)
- **Medium** (`2px`): Input focus ring (inset, via box-shadow), outlined interactive elements

## 6. Depth & Elevation

| Level | Treatment | Use |
|---|---|---|
| Flat | None; background color only | Navigation, hero bands, most card surfaces |
| Micro | `rgba(189, 189, 189, 0.12) 0px 0px 0px 1px, rgba(1, 4, 4, 0.36) 0px 8px 12px 0px, rgba(1, 4, 4, 0.5) 0px 0px 1px 1px` | Navigation bar, prominent containers |
| Hover Lift | `transform: translateY(-5px)` | Card and container hover state; signal interactivity without shadow |
| Input Focus | `inset 0 0 0 2px var(--ds-border-focused, #388bff)` | Text input focus ring; inset 2px ring |

**Shadow Philosophy**

The system employs **layered-micro elevation**—a barely-there approach using multiple transparent layers stacked for subtle depth. The only measured shadow applies to navigation and high-level containers; most UI remains flat. Hover depth is communicated via **transform** (`translateY(-5px)`) rather than shadow intensification, keeping the visual language light and fast. This strategy prioritizes scannability and maintains focus on content.

### Opacity Levels

- **50%** (`0.50`) — Muted or secondary states; image overlays, disabled hover states
- **70%** (`0.70`) — Mid-tone reduction; secondary emphasis, decorative layers

### Z-index / Layering

- **Base** = `1`, `2`, `4` — Default stacking; content and card layers
- **Dropdown** = `19`, `20`, `25`, `70`, `80` — Progressive stacking for modals, popovers, dropdowns, and sticky overlays; `80` is the topmost layer (toast notifications, true modals)

## 7. Do's and Don'ts

### Do

- Use `{colors.primary}` (`#0065FF`) for all primary CTAs, active states, and brand accent moments. It is the system's signal color and must remain consistent.
- Maintain consistent `{spacing.md}` (`16px`) horizontal padding on all sections, mobile through desktop. This is the visual spine of the layout.
- Apply border radius only via the published scale (`0px`, `4px`, `6px`). Do not introduce intermediate values like `8px`.
- Layer cards and containers using the micro-shadow treatment only on navigation and high-prominence surfaces; keep most UI flat.
- Use the two-font strategy: Charlie Display for all headings and button labels, Charlie Text for body and links.
- Respect typography hierarchy: do not skip heading levels. Use `{typography.heading-lg}` for section headers, `{typography.heading-md}` for subsections.
- Apply text transforms (`uppercase`) only to button labels, navigation, and designated label roles—never to body copy or headings outside their defined styles.
- Communicate interactivity via color (primary blue on hover/active), border style (outline buttons), or transform (hover lift on cards), never via multiple shadows.

### Don't

- Do not invent new colors outside the extracted palette. The system does not declare semantic error/success/warning colors; communicate validation via input border changes and form-level feedback text only.
- Do not round spacing values. Use only the published increments (`4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`, `40px`, `48px`, `52px`).
- Do not apply shadows to functional UI elements (buttons, inputs, form controls). Shadows are reserved for navigation and decorative contexts only.
- Do not use letter-spacing other than `0px`. The system does not employ condensed or expanded tracking.
- Do not mix heading families. Charlie Display for all headings; Charlie Text for body. Atlassian Sans is utility-only (forms).
- Do not change line height within a role. Each typography entry has a fixed line-height; do not modify it per context.
- Do not overuse `{colors.surface-alt}` (`#172B4D`). Reserve it for full-width hero sections, footer, and high-contrast band backgrounds.
- Do not assign role or meaning to the six unassigned accent colors (`#091E42`, `#505F79`, `#DEEBFF`, `#4688EC`, `#EAE6FF`, `#1F1F21`). They are decorative only.

## 8. Responsive Behavior

### Breakpoints

| Breakpoint | Viewport Width | Content Max Width | Grid Columns | Nav Links Visible | CTA Size | Section Padding X |
|---|---|---|---|---|---|---|
| Mobile | 375px | 343px | 1 | 2 | Standard | 16px |
| Tablet | 768px | 736px | 1 | 2 | Standard | 16px |
| Desktop | 1024px | 1024px | 4 | 2–All | Standard | 16px |
| Large | 1280px | 1140px | 4 | All | Standard | 16px |
| XL | 1440px | 1140px | 4 | All | Standard | 16px |

**Breakpoint Transition Notes:**
- Mobile to Tablet (375 → 768px): Column count remains 1; content width grows; no visible layout shift.
- Tablet to Desktop (768 → 1024px): Column count expands to 4; content area width increases to 1024px.
- Desktop to Large (1024 → 1280px): Column count remains 4; content max-width caps at 1140px.
- Large to XL (1280 → 1440px): No visible change; layout remains at 1140px max-width.

### Touch Targets

- **Minimum height**: `48px` (implicit from button sizing; `49.9844px` measured on primary buttons)
- **Minimum width**: `48px` (implicit; buttons and icon buttons are at least this size)
- **Spacing between touch targets**: `{spacing.sm}` (`12px`) minimum horizontal, `{spacing.md}` (`16px`) minimum vertical to prevent accidental activation

### Collapsing Strategy

- **Mobile (< 768px)**:
  - Single-column layout; full-width cards and containers
  - Navigation reduces to 2 visible links; remaining items collapse into menu (not explicitly measured, but standard pattern)
  - Hero headings scale down to fit: `32px` at 375px (measured); `44px` at 768px
  - Section padding remains `16px` on all sides

- **Tablet (768–1023px)**:
  - Single-column layout continues
  - Headings remain at `44px`
  - Section padding: `16px` horizontal
  - Navigation links remain visible (2 count)

- **Desktop (≥1024px)**:
  - 4-column grid layout unlocks
  - Content max-width constrained to `1024px` (1024–1279px) or `1140px` (1280px+)
  - Headings expand to `48px`
  - All navigation links visible (menu toggle disappears)
  - Section padding: `16px` horizontal (consistent across all breakpoints)

## 9. Agent Prompt Guide

### Quick Color Reference

- **Primary CTA**: Primary (`#0065FF`) — use for all call-to-action buttons, active links, brand accent moments
- **Page Background**: Canvas (`#FFFFFF`) — default surface for all content areas
- **Heading Text**: On Primary (`#000000`) — primary text, labels, contrast-critical text
- **Body Text**: Body (`#A9ABAF`) — paragraph copy, secondary text
- **Secondary Text**: Muted (`#CECFD2`) — captions, metadata, de-emphasized content
- **Borders & Dividers**: Hairline (`#E3E4F2`) — 1px lines, subtle separation
- **Hero & Footer Background**: Surface Alt (`#172B4D`) — full-width dark band backgrounds
- **Link Color**: Primary (`#0065FF`) within body text; uses Link (`#669DF1`) in secondary contexts

### Iteration Guide

1. **Buttons**: All buttons use either `{colors.primary}` fill (action) or `{colors.on-primary}` text (secondary); borders are thin (`1px`) and match the fill color. Border radius is always `6px` for compact buttons, `0px` for full-width/large variants.
2. **Spacing**: Use only published increments (`4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`, `40px`, `48px`, `52px`). Section horizontal padding is locked at `16px` mobile through desktop.
3. **Typography**: Charlie Display for headings and buttons; Charlie Text for body and links; Atlassian Sans for form labels only. Do not mix families within a role.
4. **Elevation**: Only navigation and high-prominence containers use the micro-shadow; all other UI is flat. Hover depth is `transform: translateY(-5px)`, never shadow intensification.
5. **Color**: The primary blue (`#0065FF`) is the only brand color. Do not invent semantic reds/greens/yellows; communicate state through borders, text, and form-level feedback instead.
6. **Radius**: Use `6px` for buttons and cards; `0px` for large/full-width elements. Do not use intermediate values (`4px`, `8px`).
7. **Focus States**: Input and button focus is a 2px inset ring (`#388bff` for inputs, varies for buttons). Links use a subtle box-shadow glow (`0.2rem` offset, 50% opacity shadow color).

## 10. Known Gaps

- **Semantic Status Colors**: No error, success, warning, or info colors are declared in the site's stylesheets. The system does not expose a semantic color ramp; validation and state feedback must be communicated via input border changes (e.g., red border on error) or inline form text, not color alone.
- **Dark Mode / Themes**: The extracted palette represents the light theme only. No dark mode variant was detected or extracted; `themes` metadata indicates one side is derived, not measured.
- **Interaction States Beyond Focus/Hover/Active**: The extraction captured `:focus`, `:hover`, and `:active` states for buttons, links, and inputs. Other states (`:visited`, `:disabled` applied to links, complex multi-state interactions) were not fully covered and may exist in unread stylesheets.
- **Cross-Origin Stylesheets**: Some external CSS files were inaccessible during extraction; CSS-declared properties (e.g., pseudo-element positioning, filter effects, animation timing) may not be fully represented.
- **Surfaces Behind Authentication**: The site's logged-in dashboard and authenticated product pages were not visited; the extraction covers public-facing pages only.
- **Unassigned Accent Colors**: Six colors (`#091E42`, `#505F79`, `#DEEBFF`, `#4688EC`, `#EAE6FF`, `#1F1F21`) have no measured functional role. They appear in decorative contexts (gradient backgrounds, illustration overlays) but lack a declared design system purpose. Treat them as reference-only or for future decorative use.
- **Motion & Animation Timing**: The extraction recorded transform properties (e.g., `hover:translateY(-5px)`) but did not capture transition durations, easing curves, or animation keyframes. These may exist in CSS but were not extracted.
- **Component Variants Not Measured**: Badges, toggles, chips, tabs, and other potential components were not present on the analyzed pages. The document covers only components observed in the extraction (buttons, links, inputs, cards, navigation, footer).

---

**Extraction Coverage**: 6 pages analyzed across the Trello public site. This document represents the systemic design system inferred from token aggregation, not any single page. Users of this document should validate component usage in the live product and check for undocumented patterns on internal/authenticated surfaces.