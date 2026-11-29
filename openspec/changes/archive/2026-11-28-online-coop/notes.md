# Notes

## 9.2 Host cost and bandwidth (2026-11-28)

Measured in Node (V8, same engine as Chrome) on the development machine (desktop CPU), building one
patch every 2 ticks for 60 s with the host and one guest walking.

| Town | Entities | State JSON | Snapshot (gzip) | Patch build, median / p95 / max | Per guest |
|---|---|---|---|---|---|
| Developed medium (visitors.v4 fixture) | 1565 | 254 KB | 23 KB | 0.60 / 0.82 / 2.5 ms | 23 KB/s |
| New large starter town | 2687 | 435 KB | 39 KB | 1.03 / 1.23 / 1.9 ms | 25 KB/s |

- The first measurement had a median of 3.9 ms on the large map. That was because every entity was
  stringified with the rounding replacer. Now only walkers (residents, visitors) and players are
  rounded, and static entities are stringified plainly. That brought it within the 2 ms budget, so
  design Decision 2's tree fallback wasn't needed. Sapling growth (`grow`) is still sent because
  `Nature.tsx` scales saplings by it.
- One run showed a single 113 ms outlier that didn't come back in later runs. It was most likely
  load on the machine from a parallel build.
- A slower laptop CPU could take 2–3× longer. That is still about 3 ms per update at 10 Hz on a
  large town, which is below 4% of one core.

## 9.1 Two-browser playtest (2026-11-28)

The host and guest were two isolated Chrome contexts on the dev server, connected through the real
public PeerJS broker (0.peerjs.com) with a direct WebRTC data channel.

**Checked and working:**
- **Room codes:** Invite friends asks for a name and opens a room (codes NVLDJS, XNRZYV, ZVELTH). The
  panel shows the code, Copy, "1 of 3 friends joined" and Stop inviting. The top-bar chip reads
  "NVLDJS · 2 players".
- **Wrong code:** "zzz zzz" gets "No town found with that code." and the entries are kept. A
  lowercase code with a space ("nvl djs") joins.
- **Joining:** the guest joins as g1 "Sam" by the Town Square, with the whole town (817 entities). The
  guest sees "Robin" on a sun tag; the host sees "Sam" on a sky tag.
- **Walking:** the guest walked 3.4 tiles with prediction, and the host saw the same final position
  (50.9, 48.1).
- **Shared coins:** the guest claimed "Sell 10 planks" and the shared coins went from 30 to 38.
- **Guest menu:** Escape shows Resume, Settings, Who's here (Robin, Sam (you)) and Leave town, and the
  town kept ticking (20 ticks a second). Settings shows only This device, with no town settings.
- **Host menu with a guest:** Escape doesn't pause. The menu has Invite friends, a Remove for Sam,
  Export and Save and quit.
- **Remove:** the guest returns to the title with "The host removed you from the town".
  - **Bug found and fixed:** removing the only guest while the host's menu was open re-paused the
    town before the leave command ran, so Sam stayed in the world until Resume. The host now applies
    the leave straight away (regression test in coop.test.ts).
- **Rejoin:** after Stop inviting and a new room, Sam rejoins with the new code as g1 with the same 12
  logs.
- **Edge arrow:** a sky "S" arrow at the screen edge points to Sam when Sam is off-screen.
- **Host quits:** Save and quit sends the guest to the title with "The host closed the town". The
  guest's town list stays empty: guests never save.
- **Save and reload:** the host's saved town reopens with Sam away. Sam rejoins the reloaded town with
  the 12 logs kept.
- **Console:** no errors on the host.
  - **Bug found and fixed:** the guest logged a React "unmount a root while rendering" error and an
    uncaught removeChild error when its game ended. drei `<Html>` name tags were torn down mid-render.
    The guest now clears its roster first, then leaves the game screen on the next task. The guest's
    console was clean on the retest.

**Not checked in the browser:**
- **Host in a background tab:** the worker-timer ticking couldn't be exercised. DevTools reported
  `document.hidden` as false for both contexts, so the path is untested in a real hidden tab.
- **Lost connection:** the 10-second silence drop was checked only in the loopback tests (fake timers).
- **Three guests and "This town is full.":** checked only in the loopback tests.
- **Strict NAT networks:** not testable here. Both contexts were on one machine.
- **Copy button:** checked by reading the code only. It writes the code to the clipboard and reads
  "Copied" for 1.5 s. It wasn't clicked in the browser.
- **"This town is full." and the version mismatch:** checked only through the loopback tests. They
  weren't stubbed in the browser.
