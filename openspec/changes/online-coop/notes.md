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
