# bruni.to design

## Direction

This portfolio serves technical peers and hiring teams who want to see what Bruno built. It should feel precise, hands-on, and playful. The round-dot wordmark supplies the motion and identity. Work reads as a project index, and Experiments presents playable projects in full and keeps repository links compact.

The homepage keeps its centered name and contact links. The same particles form Work and Experiments as those headings enter the viewport. The sections share a left edge on desktop and mobile. Hack Infra Futuro informed the order of the dot grid and the contrast with solid text.

## Typography and color

Use Chivo for headings, body text, and links. Use IBM Plex Mono at medium weight for project roles. Both fonts use the SIL Open Font License. The particle wordmark keeps its existing glyph mask.

Use a 16 px body size and a type scale of about 1.25. The six portfolio steps are 13, 16, 20, 25, 31, and 39 px. The particle section titles scale separately, up to 112 px on desktop. Keep project prose at about 64 characters per line.

| Role                    | Light                 | Dark                   |
| ----------------------- | --------------------- | ---------------------- |
| Background              | `oklch(97% 0.005 90)` | `oklch(18% 0.012 240)` |
| Surface                 | `oklch(99% 0.003 90)` | `oklch(23% 0.013 240)` |
| Muted surface           | `oklch(93% 0.009 90)` | `oklch(27% 0.013 240)` |
| Text                    | `oklch(22% 0.015 55)` | `oklch(94% 0.01 80)`   |
| Muted text              | `oklch(45% 0.016 60)` | `oklch(75% 0.013 75)`  |
| Border                  | `oklch(85% 0.01 75)`  | `oklch(36% 0.014 240)` |
| Accent                  | `oklch(48% 0.12 47)`  | `oklch(77% 0.105 62)`  |
| Strong accent and focus | `oklch(39% 0.11 47)`  | `oklch(86% 0.085 67)`  |

Plain CSS custom properties supply the palette to the page and the theme wave. The portfolio has no status controls that require success, warning, or error colors. Use flat surfaces and whitespace between homepage projects. Existing button and policy-page radii continue to use their own tokens.

## Layout and interaction

- Use a 4 px spacing base. Keep a project name and its role close, then leave more room between projects and sections.
- In Work, place the name and role on the left and the contribution on the right. Keep the contribution and technical details in the same column. Stack the projects on small screens and justify the intro and project paragraphs.
- Keep project summaries, direct links, and gameplay previews visible. Reveal longer explanations in place with a flat copper "View details" control. Keep entries with only a summary free of disclosure controls.
- Use the same project title size and column layout for all four experiments. Each title links to its project. Mass Effect and Songuess include gameplay GIFs. MIKE and OGAI stay brief and use the muted summary color.
- Put gameplay previews below the project titles on desktop. Center them after the descriptions on mobile. Use the same Mass Effect recording at both sizes. Use the Songuess mobile recording at widths up to 720 px. Each preview starts when it comes into view. With reduced motion, display the static poster.
- External links share the same arrow, which moves up and right on hover or keyboard focus. Keep visible focus outlines and honor reduced motion for the arrows, particles, and theme wave.
- Use meaningful headings and alt text for gameplay previews. Work and Experiments share the same link underlines and arrow motion on hover and keyboard focus.

## Design and accessibility checks

- In Chromium, Work and Experiments form from particles at desktop and mobile widths. Work responds to the pointer and settles back into its word shape.
- Project arrows move on hover. At a 320 px viewport with reduced motion, the headings stay readable as text and the page fits without horizontal scrolling.
- The Work and Experiments entries use whitespace between projects.
- Checked that each experiment has one title link and that Chrome loads the correct preview at desktop and mobile widths.

## Changelog

- 2026-12-06. Record the accepted homepage changes for Work, Experiments, and the visual system.
- 2026-12-06. Restore the particle headings, animated arrows, and project descriptions. Use whitespace between projects and place the simulation image within its project entry.
- 2026-12-06. Enlarge particle headings, unify the experiment layout, and add recorded gameplay previews.
- 2026-12-06. Center the stacked portfolio and reduce preview chrome to the gameplay itself.
- 2026-12-06. Restore the left edge on mobile and justify the paragraphs.
