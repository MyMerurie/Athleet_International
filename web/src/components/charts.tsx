import { Box, Stack, Typography } from '@mui/material';
import { BRAND } from '../theme';

/** Rounds the axis maximum up to a friendly number (5, 10, 20, 50, 100, …). */
function niceMax(v: number) {
  if (v <= 5) return 5;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

/**
 * Vertical bar chart from the dashboard design: dashed gridlines, the tallest bar in orange,
 * the others alternating blue and pink. Pure SVG, scales to its container.
 */
export function BarChart({ data, height = 240 }: { data: { label: string; value: number }[]; height?: number }) {
  const W = 520;
  const H = height;
  const pad = { l: 40, r: 12, t: 16, b: 30 };
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const top = Math.max(...data.map((d) => d.value));
  // niceMax always returns a multiple of 5, so five equal steps give whole numbers.
  const ticks = [0, 1, 2, 3, 4, 5].map((i) => (max / 5) * i);
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const slot = iw / Math.max(1, data.length);
  const bw = Math.min(56, slot * 0.55);
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  let other = 0;
  return (
    <Box component="svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Bar chart" sx={{ width: '100%', height: 'auto', display: 'block' }}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={BRAND.border} strokeDasharray={t ? '4 4' : undefined} />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill={BRAND.text}>{t}</text>
        </g>
      ))}
      {data.map((d, i) => {
        const x = pad.l + slot * i + (slot - bw) / 2;
        const isTop = d.value > 0 && d.value === top;
        const fill = isTop ? BRAND.orange : (other++ % 2 === 0 ? BRAND.primary : BRAND.pink);
        const h = Math.max(0, pad.t + ih - y(d.value));
        return (
          <g key={d.label}>
            {h > 0 && <rect x={x} y={y(d.value)} width={bw} height={h} fill={fill} rx="2"><title>{`${d.label}: ${d.value}`}</title></rect>}
            {d.value > 0 && <text x={x + bw / 2} y={y(d.value) - 6} textAnchor="middle" fontSize="12" fontWeight="500" fill={BRAND.text}>{d.value}</text>}
            <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="13" fill={BRAND.text}>{d.label}</text>
          </g>
        );
      })}
    </Box>
  );
}

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

/** Donut with the total in the middle and a legend (percent and count) beside it. */
export function DonutChart({ segments, centerLabel = 'Total' }: { segments: DonutSegment[]; centerLabel?: string }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  const R = 70;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const pct = (v: number) => (total ? Math.round((v * 100) / total) : 0);
  return (
    // The legend drops under the ring when the card is too narrow for both.
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 4, width: '100%' }}>
      <Box sx={{ position: 'relative', width: 260, maxWidth: '100%', aspectRatio: '1', flexShrink: 0 }}>
        <svg viewBox="0 0 180 180" width="100%" height="100%" role="img" aria-label={`${centerLabel}: ${total}`}>
          <circle cx="90" cy="90" r={R} fill="none" stroke="#EEF2F7" strokeWidth="26" />
          {total > 0 && segments.filter((s) => s.value > 0).map((s) => {
            const len = (s.value / total) * C;
            const el = (
              <circle key={s.label} cx="90" cy="90" r={R} fill="none" stroke={s.color} strokeWidth="26"
                strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} transform="rotate(-90 90 90)">
                <title>{`${s.label}: ${s.value}`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
        </svg>
        <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
          <Box>
            <Typography sx={{ fontSize: 36, fontWeight: 700, color: BRAND.primary, lineHeight: 1.1 }}>{total.toLocaleString()}</Typography>
            <Typography color="text.secondary">{centerLabel}</Typography>
          </Box>
        </Box>
      </Box>
      <Box sx={{ flex: '1 1 200px', maxWidth: 320 }}>
        {segments.map((s, i) => (
          <Stack key={s.label} direction="row" alignItems="center" spacing={1.5}
            sx={{ py: 2, borderBottom: i < segments.length - 1 ? `1px solid ${BRAND.border}` : 0 }}>
            <Box sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: s.color }} />
            <Typography sx={{ flexGrow: 1, fontSize: 18 }}>{s.label}</Typography>
            <Typography sx={{ fontSize: 18 }}>
              <Box component="span" sx={{ color: s.color, fontWeight: 500 }}>{pct(s.value)}%</Box> ({s.value.toLocaleString()})
            </Typography>
          </Stack>
        ))}
      </Box>
    </Box>
  );
}
