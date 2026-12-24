import React from 'react';
import { AppShell } from '@/components/AppShell';

// Every page with the site's header, sidebar and shortcuts. The presenter,
// shabad review and redirect routes sit outside this group, without the shell.
export default function ShellLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
