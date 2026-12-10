import type { ReactElement } from 'react';
import LaptopOutlinedIcon from '@mui/icons-material/LaptopOutlined';
import { EmptyState, PageHeader, Panel } from './common';
import { useIsPhone } from './useIsPhone';

/** Sections too wide or too fiddly for a phone say so instead of showing a squeezed page. */
export function LaptopOnly({ title, children }: { title: string; children: ReactElement }) {
  const phone = useIsPhone();
  if (!phone) return children;
  return (
    <>
      <PageHeader title={title} />
      <Panel sx={{ py: 3 }}>
        <EmptyState text="This section can only be viewed on a laptop." icon={<LaptopOutlinedIcon />} />
      </Panel>
    </>
  );
}
