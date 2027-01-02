# Mannequin Mayhem: Neon Edition private beta QA

Branch: `beta/private-beta-1`. No pull request, merge, or publish.

## Difficulty and Mayhem (#15)

Mayhem is the fourth preset, after Hard. Tuning stays above Hard: damage 1.45, speed 1.16, pickup 0.6, chase 1.32, health 1.15, melee cooldown 0.9, ranged cooldown 0.82, wave 1.12, spawn 0.9, boss damage 1.08, boss cadence 0.9, boss wave 1.25. Colossus telegraphs stay at or above 1.1 s (#5).

The difficulty menu uses the existing neon type. Mayhem breathes on a 1.25 s `mayhemGlow` pulse. The HUD and results card keep a steady magenta glow. Reduced motion turns the menu pulse into a steady glow.

Saves and scores use `mmneon_beta_best_mayhem`, `mmneon_beta_lvbest_mayhem`, `mmneon_beta_save_mayhem`, and `mmneon_beta_deaths_mayhem`.

Playwright: `src/test_beta.js` 40/40 PASS, including Mayhem selection, multipliers, persistence, keyboard navigation, menu pulse, steady HUD, and reduced motion.

## Campaign beatability

The QA player is `src/qa_campaign.js`. Damage, ammo, pickups, and enemy behaviour stay live. The player can see enemy positions and recover when mall pathing stalls. Seed 7 was requested for repeatability, but reruns still diverged.

Best Hard run, seed 7, `/opt/cursor/artifacts/qa/campaign-hard-seed7k/campaign.json`:

| Encounter | Result | Min health | Ammo left | Deaths |
| --- | --- | --- | --- | --- |
| Level 1 | PASS | 100 | 658 | 0 |
| Level 2 | PASS | 37.6 | 540 | 0 |
| Level 3 | PASS | 15.1 | 472 | 0 |
| Level 4 | PASS | 21.1 | 294 | 0 |
| Level 5 | FAIL | 0 | 699 | 1 |
| Colossus phases 1-3 | NOT REACHED | | | |

Level 5 died on wave 10. Later Hard reruns on the same script did not repeat the level 1-4 clear. The Hard baseline is therefore not yet a reliable full clear.

Mayhem run, seed 7, `/opt/cursor/artifacts/qa/campaign-mayhem-seed7/campaign.json`:

| Encounter | Result | Min health | Ammo left | Deaths |
| --- | --- | --- | --- | --- |
| Level 1 | PASS | 100 | 395 | 0 |
| Level 2 | PASS | 49.5 | 101 | 0 |
| Level 3 | FAIL | 0 | 25 | 1 |
| Level 4 | NOT REACHED | | | |
| Level 5 | NOT REACHED | | | |
| Colossus phases 1-3 | NOT REACHED | | | |

Mayhem was not tuned down. Hard has not cleared level 5 or the Colossus, and Hard level 3 itself failed on later reruns, so the Mayhem level 3 death is not yet a confirmed difficulty failure.

## Visual checks rechecked this session

- Wing palms under the Level 2 slab: PASS. Measured palm tops are about 3.81 to 3.89 m. Floor 2 is at 5.6 m, so the crowns sit below the slab.
- Bench under AEROBICS PLUS: the captured back view shows the bench clear of the escalator. Seat facing was not remeasured from a front view this session.
- Mayhem menu, HUD, and results styling: PASS from the captured menu, HUD, and results screens, and from the 40 Playwright checks.
- BE KIND REWIND palm-row benches: left deferred, as requested.

Other checklist photos from earlier captures remain in `/opt/cursor/artifacts/qa/`. They were not all re-opened in this session.

## Scope items

| Item | Status |
| --- | --- |
| #1 Ranged mannequins | Present. Mayhem shortens ranged cooldown. |
| #2 Health drops | Present. Mayhem pickup multiplier is 0.6. |
| #3 Weapon roles | Covered by the beta tests. |
| #4 Weapon-switch bonus | Covered by the beta tests. |
| #5 Dodgeable melee | Covered by the beta tests. Mayhem keeps telegraphs at or above 1.1 s. |
| #6 Enemy reactions | Present in the beta build. |
| #7 Directional damage | Covered by the beta tests. |
| #8 Controller vibration | Covered by the beta tests. |
| #10 Wave pacing | Present in the beta build. |
| #13 Boss preparation | Present in the beta build. |
| #15 Difficulty presets | Easy, Normal, Hard, and Mayhem. |
| #18 Raw mouse input | Covered by the beta tests. |
| #19 Tab-hidden pause | Covered by the beta tests. |
| #20 3D audio | Removed. Enemy and effect sounds use the original stereo path. Muffling and room echo stay as volume and filter effects. |
| #21 Saved progress | Covered by the beta tests. |
| #22 Share and daily challenge | Covered by the beta tests. |
| #23 Batched mannequin materials | Covered by the beta tests. |
| #24 Shader warm-up | Covered by the beta tests. |
| #25 Staged startup | Covered by the beta tests. |
| #27 Lost graphics recovery | Covered by the beta tests. |
| #28 itch.io drafts | `/opt/cursor/artifacts/itch-devlog-drafts.md` |
| #30 Cross-browser smoke | Not rerun in this session. |
| #16, #29, #9, #11, #12, #14, #17, #26 | Out of scope. |

## Artifacts

- `/opt/cursor/artifacts/mannequin-mayhem-BETA.html`
- `/opt/cursor/artifacts/itch-devlog-drafts.md`
- `/opt/cursor/artifacts/qa-beta-report.md`
